"""Periodic cleanup jobs — prune stale webhook_events and audit_logs."""
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, text

from app.database import async_session
from app.models.audit_log import AuditLog
from app.models.oauth_pending import OAuthPending
from app.models.oauth_state import OAuthState
from app.models.webhook_event import WebhookEvent

logger = logging.getLogger(__name__)

_LOCK_CLEANUP = 740703

WEBHOOK_EVENT_TTL = timedelta(days=30)
AUDIT_LOG_TTL = timedelta(days=365)


async def run_pending_cleanup() -> None:
    """Fast loop — only prunes oauth_pending + oauth_states. Cheap, runs often."""
    async with async_session() as db:
        now = datetime.now(timezone.utc)
        r = await db.execute(delete(OAuthPending).where(OAuthPending.expires_at <= now))
        p = r.rowcount or 0
        r = await db.execute(delete(OAuthState).where(OAuthState.expires_at <= now))
        s = r.rowcount or 0
        await db.commit()
        if p or s:
            logger.info("pending cleanup: oauth_pending=%d oauth_states=%d", p, s)


async def run_cleanup() -> None:
    """Remove old webhook dedupe rows, expired OAuth states, aged audit logs.

    Idempotent DELETEs — safe to run concurrently from multiple workers.
    """
    async with async_session() as db:
        now = datetime.now(timezone.utc)

        # Prune webhook events older than TTL
        r = await db.execute(
            delete(WebhookEvent).where(WebhookEvent.received_at < now - WEBHOOK_EVENT_TTL)
        )
        webhook_pruned = r.rowcount or 0

        # Prune expired oauth states (safety net — states are also popped on use)
        r = await db.execute(delete(OAuthState).where(OAuthState.expires_at <= now))
        oauth_pruned = r.rowcount or 0

        # Prune expired oauth_pending (FB OAuth → page picker handoff)
        r = await db.execute(delete(OAuthPending).where(OAuthPending.expires_at <= now))
        oauth_pruned += r.rowcount or 0

        # Prune audit logs older than TTL
        r = await db.execute(delete(AuditLog).where(AuditLog.created_at < now - AUDIT_LOG_TTL))
        audit_pruned = r.rowcount or 0

        await db.commit()
        if webhook_pruned or oauth_pruned or audit_pruned:
            logger.info(
                "cleanup: webhook=%d oauth=%d audit=%d",
                webhook_pruned, oauth_pruned, audit_pruned,
            )
