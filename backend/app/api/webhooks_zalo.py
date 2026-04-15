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

    Always returns 200 so Zalo accepts the webhook URL.
    Only processes messages when signature is valid.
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
        logger.warning("Zalo webhook: no connection for app_id=%s", zalo_app_id)
        return {"ok": True}

    # Mark webhook as subscribed on first successful ping
    if not conn.webhook_subscribed:
        async with async_session() as db:
            r = await db.execute(
                select(Connection).where(Connection.id == conn.id)
            )
            c = r.scalar_one()
            c.webhook_subscribed = True
            await db.commit()
            logger.info("Zalo webhook subscribed for %s (%s)", c.name, zalo_app_id)

    # Verify signature using OA Secret Key (stored in meta), fall back to app_secret
    try:
        oa_secret_enc = (conn.meta or {}).get("oa_secret_enc")
        print(f"[ZALO FLOW] conn={conn.name}, has_oa_secret={bool(oa_secret_enc)}, meta_keys={list((conn.meta or {}).keys())}", flush=True)
        verify_key = decrypt(oa_secret_enc) if oa_secret_enc else decrypt(conn.app_secret_enc)
        valid = await zalo_adapter.verify_webhook(headers, body, app_secret=verify_key, app_id=zalo_app_id)
    except Exception as e:
        print(f"[ZALO FLOW] ERROR in verify: {e}", flush=True)
        valid = False
    if not valid:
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
        logger.warning("Zalo webhook: no integration for connection app_id=%s", zalo_app_id)
        return {"ok": True}

    for msg in messages:
        await ingest_inbound(integration, msg)
    return {"ok": True}
