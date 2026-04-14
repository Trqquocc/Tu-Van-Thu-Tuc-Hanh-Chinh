"""Audit logging service — one-call helper to record admin actions.

Usage:
    await audit(db, agent, "channel.integration.connect",
                target_type="channel_integration", target_id=str(i.id),
                meta={"platform": "facebook"}, request=request)
"""
import logging
from typing import Any

from fastapi import Request

from app.models.audit_log import AuditLog

logger = logging.getLogger(__name__)


async def audit(
    db,
    agent: Any | None,
    action: str,
    *,
    target_type: str | None = None,
    target_id: str | None = None,
    meta: dict | None = None,
    request: Request | None = None,
) -> None:
    """Persist an audit entry. Never raises — failures are logged and swallowed.

    The caller is responsible for committing the session (or not). We add the row
    and flush so the insert is visible in the same transaction without forcing a
    commit that would break upstream logic.
    """
    try:
        ip = None
        ua = None
        if request is not None:
            ip = request.client.host if request.client else None
            ua = request.headers.get("user-agent")
        row = AuditLog(
            actor_agent_id=getattr(agent, "id", None),
            action=action,
            target_type=target_type,
            target_id=target_id,
            meta=meta or {},
            ip_address=ip,
            user_agent=ua,
        )
        db.add(row)
        await db.flush()
    except Exception as e:
        logger.warning("audit log failed for action=%s: %s", action, e)
