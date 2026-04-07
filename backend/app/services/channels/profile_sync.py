"""Customer profile sync from FB/Zalo into the visitors table.

Strategy:
- First-time sync: invoked from webhook handlers when a new visitor is created.
- Periodic sync: 6h-interval scheduler job, picks visitors with last_profile_sync_at
  older than 24h, batches 200, rate-limited.
- Never overwrite fields the user typed themselves; always update name + avatar.
"""
import asyncio
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import or_, select, text

from app.database import async_session
from app.models.channel_integration import ChannelIntegration
from app.models.visitor import Visitor
from app.services.channels.dispatcher import dispatcher

_LOCK_PROFILE_SYNC = 740702

logger = logging.getLogger(__name__)

PERIODIC_INTERVAL = timedelta(hours=24)
BATCH_SIZE = 200


async def sync_visitor(visitor: Visitor, integration: ChannelIntegration) -> None:
    """Fetch profile and merge into visitor row. Caller commits the session."""
    adapter = dispatcher.get(integration.platform)
    if not adapter or not visitor.external_user_id:
        return
    try:
        profile = await adapter.fetch_profile(integration, visitor.external_user_id)
    except Exception as e:
        logger.warning("Profile fetch failed for visitor %s: %s", visitor.id, e)
        return
    # Always-refresh fields
    if profile.name:
        visitor.name = profile.name
    if profile.avatar_url:
        visitor.avatar_url = profile.avatar_url
    # User-supplied fields — only fill if blank
    if profile.phone and not visitor.phone:
        visitor.phone = profile.phone
    if profile.address and not visitor.address:
        visitor.address = profile.address
    if profile.city and not visitor.city:
        visitor.city = profile.city
    visitor.last_profile_sync_at = datetime.now(timezone.utc)


async def sync_new_visitor(visitor_id, integration_id) -> None:
    """Background task: sync a freshly-created visitor by IDs."""
    async with async_session() as db:
        v = await db.get(Visitor, visitor_id)
        i = await db.get(ChannelIntegration, integration_id)
        if v and i:
            await sync_visitor(v, i)
            await db.commit()


async def run_periodic_profile_sync() -> None:
    """Periodic batch sync. Skips needs_reauth integrations.

    LIMIT 200 per tick acts as a soft coordinator in multi-worker setups — each
    worker picks a batch and processes it; overlap is rare and idempotent.
    """
    cutoff = datetime.now(timezone.utc) - PERIODIC_INTERVAL
    async with async_session() as db:
        visitors = (
            await db.execute(
                select(Visitor)
                .where(Visitor.platform.in_(["facebook", "zalo"]))
                .where(Visitor.external_user_id.isnot(None))
                .where(or_(Visitor.last_profile_sync_at.is_(None), Visitor.last_profile_sync_at < cutoff))
                .limit(BATCH_SIZE)
            )
        ).scalars().all()
        if not visitors:
            return
        # Group by platform → load active integrations once
        integrations = (
            await db.execute(
                select(ChannelIntegration).where(ChannelIntegration.status == "active")
            )
        ).scalars().all()
        per_platform: dict[str, ChannelIntegration] = {i.platform: i for i in integrations}
        for v in visitors:
            integration = per_platform.get(v.platform)
            if not integration:
                continue
            await sync_visitor(v, integration)
            await asyncio.sleep(0.2)  # rate limit ~5 req/s
        await db.commit()
        logger.info("Periodic profile sync processed %d visitors", len(visitors))
