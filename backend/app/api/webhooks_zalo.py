"""Zalo OA webhook endpoint — per-app routing by Zalo App ID."""
import logging

from fastapi import APIRouter, Request
from sqlalchemy import select

from app.database import async_session
from app.models.channel_integration import ChannelIntegration
from app.models.connection import Connection
from app.services.channels.crypto import decrypt
from app.services.channels.dedupe import is_duplicate
from app.services.channels.ingest import ingest_inbound
from app.services.channels.zalo import zalo_adapter
from app.services.rate_limiter import webhook_limiter

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/webhooks/zalo/{zalo_app_id}")
async def zalo_event(zalo_app_id: str, request: Request):
    """Receive webhook events for a Zalo OA connection.

    Always returns 200 so Zalo keeps sending events.
    Verifies signature with HMAC-SHA256(OA_Secret_Key, raw_body).
    """
    if not webhook_limiter.allow(f"zalo:{zalo_app_id}"):
        return {"ok": False, "rate_limited": True}

    body = await request.body()
    headers = dict(request.headers)

    # Find connection by app_id
    async with async_session() as db:
        r = await db.execute(
            select(Connection).where(
                Connection.platform == "zalo",
                Connection.app_id == zalo_app_id,
            )
        )
        conn = r.scalar_one_or_none()

    if not conn:
        return {"ok": True}

    # Mark webhook as subscribed on first ping
    if not conn.webhook_subscribed:
        async with async_session() as db:
            r = await db.execute(select(Connection).where(Connection.id == conn.id))
            c = r.scalar_one()
            c.webhook_subscribed = True
            await db.commit()

    # Verify signature using OA Secret Key
    # TEMP: hardcode to rule out encrypt/decrypt issues
    oa_secret_enc = (conn.meta or {}).get("oa_secret_enc")
    verify_key_db = decrypt(oa_secret_enc) if oa_secret_enc else decrypt(conn.app_secret_enc)
    verify_key_hard = "YyGg8y7mDTHr48SNbypN"
    print(f"[ZALO KEY] db_key='{verify_key_db}' hard_key='{verify_key_hard}' match={verify_key_db == verify_key_hard}", flush=True)
    verify_key = verify_key_hard  # use hardcoded for now
    valid = await zalo_adapter.verify_webhook(headers, body, app_secret=verify_key, app_id=zalo_app_id)
    if not valid:
        import hmac as _hmac, hashlib as _hl
        sig = headers.get("x-zevent-signature", "").replace("mac=", "")
        ts = headers.get("x-zevent-timestamp", "")
        # Log all x-zevent headers for debugging
        zevent_hdrs = {k: v for k, v in headers.items() if "zevent" in k.lower()}
        # Try with timestamp.body
        payload_ts = ts.encode() + b"." + body if ts else body
        computed_ts = _hmac.new(verify_key.encode(), payload_ts, _hl.sha256).hexdigest()
        computed_raw = _hmac.new(verify_key.encode(), body, _hl.sha256).hexdigest()
        print(f"[ZALO VERIFY] FAIL headers={zevent_hdrs} sig={sig[:20]} ts='{ts}' comp_ts={computed_ts[:20]} comp_raw={computed_raw[:20]} key={verify_key[:8]}", flush=True)
        return {"ok": True}

    # Deduplicate
    if await is_duplicate("zalo", body):
        return {"ok": True, "dedup": True}

    # Parse and ingest messages
    payload = await request.json()
    messages = await zalo_adapter.parse_event(payload)
    if not messages:
        return {"ok": True}

    # Find integration linked to this connection
    async with async_session() as db:
        r = await db.execute(
            select(ChannelIntegration).where(
                ChannelIntegration.connection_id == conn.id,
                ChannelIntegration.platform == "zalo",
            )
        )
        integration = r.scalar_one_or_none()

    if not integration:
        logger.warning("Zalo webhook: no integration for app_id=%s", zalo_app_id)
        return {"ok": True}

    for msg in messages:
        await ingest_inbound(integration, msg)
    return {"ok": True}
