"""Audit log API — admin-only list endpoint with simple filters."""
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select

from app.database import get_db
from app.models.audit_log import AuditLog
from app.services.auth import require_admin
from app.services.org_context import get_current_org_id

router = APIRouter()


@router.get("/api/audit-logs")
async def list_audit_logs(
    action: str | None = Query(None),
    limit: int = Query(100, le=500),
    _=Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db=Depends(get_db),
):
    q = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
    if action:
        q = q.where(AuditLog.action == action)
    if org_id is not None:
        q = q.where(AuditLog.organization_id == org_id)
    rows = (await db.execute(q)).scalars().all()
    return [
        {
            "id": str(r.id),
            "actor_agent_id": str(r.actor_agent_id) if r.actor_agent_id else None,
            "action": r.action,
            "target_type": r.target_type,
            "target_id": r.target_id,
            "meta": r.meta,
            "ip_address": r.ip_address,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]
