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

    # Try both OA Secret Key AND App Secret
    import hmac as _hmac, hashlib as _hl
    sig = headers.get("x-zevent-signature", "").replace("mac=", "")
    oa_secret_enc = (conn.meta or {}).get("oa_secret_enc")
    oa_key = decrypt(oa_secret_enc) if oa_secret_enc else None
    app_key = decrypt(conn.app_secret_enc)
    keys_to_try = {}
    if oa_key:
        keys_to_try["oa_secret"] = oa_key
    if app_key:
        keys_to_try["app_secret"] = app_key
    found = False
    for name, key in keys_to_try.items():
        mac = _hmac.new(key.encode(), body, _hl.sha256).hexdigest()
        match = _hmac.compare_digest(mac, sig)
        print(f"[ZALO TRY] {name}({key[:6]}): mac={mac[:20]} sig={sig[:20]} match={match}", flush=True)
        if match:
            found = True
            break
    if not found:
        # Also try body as hex string in case
        body_hex = body.hex()
        for name, key in keys_to_try.items():
            mac = _hmac.new(key.encode(), body_hex.encode(), _hl.sha256).hexdigest()
            if _hmac.compare_digest(mac, sig):
                print(f"[ZALO TRY] {name}_hex MATCH!", flush=True)
                found = True
                break
    if not found:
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
