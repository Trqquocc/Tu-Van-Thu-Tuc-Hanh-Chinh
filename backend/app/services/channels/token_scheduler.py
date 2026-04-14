"""APScheduler jobs for token refresh & periodic profile sync.

Refresh job runs every 15 min, picks integrations whose token expires in <= 2h
and triggers adapter.refresh_token. Failures mark `needs_reauth` and emit alert.
"""
import logging
from datetime import datetime, timedelta, timezone

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlalchemy import select, text

from app.database import async_session
from app.models.channel_integration import ChannelIntegration
from app.services.channels.alerts import emit_token_alert
from app.services.channels.cleanup import run_cleanup, run_pending_cleanup
from app.services.channels.crypto import encrypt
from app.services.channels.dispatcher import dispatcher
from app.services.channels.profile_sync import run_periodic_profile_sync

# Postgres advisory lock keys — stable ints unique per job. Multi-worker safe:
# pg_try_advisory_lock returns false if another worker already holds the lock.
_LOCK_REFRESH_TOKENS = 740701
_LOCK_PROFILE_SYNC = 740702

logger = logging.getLogger(__name__)

REFRESH_BUFFER = timedelta(hours=2)
_scheduler: AsyncIOScheduler | None = None


async def _try_advisory_lock(db, key: int) -> bool:
    """Acquire a Postgres transaction-scoped advisory lock.

    We use *xact* lock (not session lock) so the lock is released automatically
    on commit/rollback. Session locks stick to pooled connections and never
    release, which breaks re-entry from the same worker on the next tick.
    """
    r = await db.execute(text("SELECT pg_try_advisory_xact_lock(:k)"), {"k": key})
    return bool(r.scalar())


async def refresh_expiring_tokens() -> None:
    """Refresh integrations whose token expires within REFRESH_BUFFER.

    Multi-worker safe via SELECT ... FOR UPDATE SKIP LOCKED — each worker grabs
    a disjoint set of rows to refresh, no coordinator required.
    """
    cutoff = datetime.now(timezone.utc) + REFRESH_BUFFER
    async with async_session() as db:
        rows = (
            await db.execute(
                select(ChannelIntegration)
                .where(ChannelIntegration.status == "active")
                .where(ChannelIntegration.token_expires_at.isnot(None))
                .where(ChannelIntegration.token_expires_at <= cutoff)
                .with_for_update(skip_locked=True)
            )
        ).scalars().all()
        for integration in rows:
            adapter = dispatcher.get(integration.platform)
            if not adapter:
                continue
            try:
                result = await adapter.refresh_token(integration)
                integration.access_token_enc = encrypt(result.access_token)
                if result.refresh_token:
                    integration.refresh_token_enc = encrypt(result.refresh_token)
                integration.token_expires_at = result.expires_at
                integration.last_refreshed_at = datetime.now(timezone.utc)
                logger.info("Refreshed %s integration %s", integration.platform, integration.id)
            except Exception as e:
                integration.status = "needs_reauth"
                logger.error("Token refresh failed for %s: %s", integration.id, e)
                await emit_token_alert(integration, str(e))
        await db.commit()


def start_scheduler() -> None:
    global _scheduler
    if _scheduler is not None:
        return
    _scheduler = AsyncIOScheduler(timezone="UTC")
    _scheduler.add_job(refresh_expiring_tokens, "interval", minutes=15, id="refresh_tokens")
    _scheduler.add_job(run_periodic_profile_sync, "interval", hours=6, id="profile_sync")
    _scheduler.add_job(run_cleanup, "interval", hours=24, id="cleanup")
    _scheduler.add_job(run_pending_cleanup, "interval", minutes=2, id="pending_cleanup")
    _scheduler.start()
    logger.info("Channel scheduler started")


def stop_scheduler() -> None:
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
