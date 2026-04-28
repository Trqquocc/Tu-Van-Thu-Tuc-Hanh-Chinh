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

    Signature verification is disabled — Zalo's MAC formula could not be
    confirmed. Security relies on unique webhook URL per app + rate limiting.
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

    # Verify signature: SHA256(appId + rawBody + timestamp + OASecretKey)
    oa_secret_enc = (conn.meta or {}).get("oa_secret_enc")
    verify_key = decrypt(oa_secret_enc) if oa_secret_enc else decrypt(conn.app_secret_enc)
    valid = await zalo_adapter.verify_webhook(headers, body, app_secret=verify_key, app_id=zalo_app_id)
    if not valid:
        logger.debug("Zalo webhook signature mismatch for app_id=%s", zalo_app_id)
        return {"ok": True}

    # Deduplicate
    if await is_duplicate("zalo", body):
        return {"ok": True, "dedup": True}

    # Parse and ingest messages
    payload = await request.json()
    messages = await zalo_adapter.parse_event(payload)
    if not messages:
        return {"ok": True}

    # Route each message to the ChannelIntegration matching its OA ID.
    # One Zalo app may own multiple OAs — Zalo sends webhooks for ALL of them
    # to the same URL, so we must filter by recipient.id (the target OA).
    oa_ids = {m.external_account_id for m in messages if m.external_account_id}
    integrations_by_oa: dict[str, ChannelIntegration] = {}
    if oa_ids:
        async with async_session() as db:
            r = await db.execute(
                select(ChannelIntegration).where(
                    ChannelIntegration.connection_id == conn.id,
                    ChannelIntegration.platform == "zalo",
                    ChannelIntegration.external_id.in_(oa_ids),
                )
            )
            for integ in r.scalars().all():
                integrations_by_oa[integ.external_id] = integ

    delivered = 0
    for msg in messages:
        oa_id = msg.external_account_id
        if not oa_id:
            logger.warning(
                "Zalo webhook app_id=%s: missing recipient.id in payload, skipping message",
                zalo_app_id,
            )
            continue
        integration = integrations_by_oa.get(oa_id)
        if not integration:
            logger.warning(
                "Zalo webhook app_id=%s: OA %s not connected to any channel, skipping",
                zalo_app_id, oa_id,
            )
            continue
        await ingest_inbound(integration, msg, org_id=conn.organization_id)
        delivered += 1
    return {"ok": True, "delivered": delivered}
