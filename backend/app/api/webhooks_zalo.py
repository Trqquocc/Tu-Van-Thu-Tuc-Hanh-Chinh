"""Zalo OA webhook endpoint — per-app routing by Zalo App ID."""
import logging

from fastapi import APIRouter, HTTPException, Request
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

    zalo_app_id is the Zalo App ID string (e.g. "3727840368761915755"), NOT a UUID.
    """
    if not webhook_limiter.allow(f"zalo:{zalo_app_id}"):
        raise HTTPException(429, "Too many requests")

    body = await request.body()
    headers = dict(request.headers)

    # Check if this connection's webhook is already subscribed
    async with async_session() as db:
        r0 = await db.execute(
            select(Connection).where(
                Connection.platform == "zalo",
                Connection.app_id == zalo_app_id,
            )
        )
        setup_conn = r0.scalar_one_or_none()
        is_setup = setup_conn and not setup_conn.webhook_subscribed

    # During initial webhook setup, accept all pings (Zalo sends test POST with signature)
    if is_setup:
        logger.info("Zalo webhook setup ping accepted for app_id=%s", zalo_app_id)
        async with async_session() as db:
            r = await db.execute(
                select(Connection).where(
                    Connection.platform == "zalo",
                    Connection.app_id == zalo_app_id,
                )
            )
            conn = r.scalar_one_or_none()
            if conn:
                conn.webhook_subscribed = True
                await db.commit()
                logger.info("Zalo Connection %s (%s) webhook marked subscribed", conn.name, zalo_app_id)
        return {"ok": True}

    async with async_session() as db:
        # Look up Connection by app_id
        r = await db.execute(
            select(Connection).where(
                Connection.platform == "zalo",
                Connection.app_id == zalo_app_id,
            )
        )
        conn = r.scalar_one_or_none()
        if not conn:
            # Fallback: try legacy lookup by channel_id (UUID)
            try:
                from uuid import UUID
                channel_uuid = UUID(zalo_app_id)
                r2 = await db.execute(
                    select(ChannelIntegration).where(
                        ChannelIntegration.channel_id == channel_uuid,
                        ChannelIntegration.platform == "zalo",
                    )
                )
                integration = r2.scalar_one_or_none()
            except (ValueError, AttributeError):
                integration = None
            if not integration:
                logger.warning("Zalo webhook: no connection/integration for app_id=%s", zalo_app_id)
                return {"ok": True, "no_integration": True}
            app_secret = decrypt(integration.app_secret_enc)
            valid = await zalo_adapter.verify_webhook(headers, body, app_secret=app_secret, app_id=zalo_app_id)
            if not valid:
                raise HTTPException(403, "Invalid signature")
            if await is_duplicate("zalo", body):
                return {"ok": True, "dedup": True}
            payload = await request.json()
            messages = await zalo_adapter.parse_event(payload)
            for msg in messages:
                await ingest_inbound(integration, msg)
            return {"ok": True}

        app_secret = decrypt(conn.app_secret_enc)

    valid = await zalo_adapter.verify_webhook(headers, body, app_secret=app_secret, app_id=zalo_app_id)
    if not valid:
        logger.warning("Zalo webhook signature FAILED for app_id=%s, sig=%s", zalo_app_id, headers.get("x-zevent-signature") or headers.get("X-ZEvent-Signature"))
        raise HTTPException(403, "Invalid signature")

    if await is_duplicate("zalo", body):
        return {"ok": True, "dedup": True}

    payload = await request.json()
    messages = await zalo_adapter.parse_event(payload)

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
        return {"ok": True, "no_integration": True}

    for msg in messages:
        await ingest_inbound(integration, msg)
    return {"ok": True}
