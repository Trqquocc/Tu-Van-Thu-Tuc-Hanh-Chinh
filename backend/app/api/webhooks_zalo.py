"""Zalo OA webhook endpoint."""
import logging
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select

from app.database import async_session
from app.models.channel_integration import ChannelIntegration
from app.services.channels.crypto import decrypt
from app.services.channels.dedupe import is_duplicate
from app.services.channels.ingest import ingest_inbound
from app.services.channels.zalo import zalo_adapter
from app.services.rate_limiter import webhook_limiter

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/webhooks/zalo/{channel_id}")
async def zalo_event(channel_id: UUID, request: Request):
    if not webhook_limiter.allow(f"zalo:{channel_id}"):
        raise HTTPException(429, "Too many requests")
    body = await request.body()
    async with async_session() as db:
        r = await db.execute(
            select(ChannelIntegration).where(
                ChannelIntegration.channel_id == channel_id,
                ChannelIntegration.platform == "zalo",
            )
        )
        integration = r.scalar_one_or_none()
    if not integration:
        raise HTTPException(404, "Integration not found")
    app_secret = decrypt(integration.app_secret_enc)
    valid = await zalo_adapter.verify_webhook(dict(request.headers), body, app_secret=app_secret)
    if not valid:
        raise HTTPException(403, "Invalid signature")
    if await is_duplicate("zalo", body):
        return {"ok": True, "dedup": True}
    payload = await request.json()
    messages = await zalo_adapter.parse_event(payload)
    for msg in messages:
        await ingest_inbound(integration, msg)
    return {"ok": True}
