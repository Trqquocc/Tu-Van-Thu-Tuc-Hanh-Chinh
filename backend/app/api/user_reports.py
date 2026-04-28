"""User reports — Role 3 submits up; Role 2 handles inbox.

Distinct from reports.py / reports_queries.py which are analytics endpoints.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.models.user_report import UserReport
from app.services.audit import audit
from app.services.auth import get_current_agent
from app.services.org_context import get_current_org_id
from app.services.permission_service import require_capability
from app.services.permissions import Role, normalize_role

router = APIRouter()

VALID_TYPES = {"bug", "escalation", "request", "feedback"}
VALID_STATUSES = {"open", "in_progress", "resolved", "dismissed"}


class ReportCreate(BaseModel):
    type: str
    subject: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1)
    context: dict | None = None


class ReportStatusUpdate(BaseModel):
    status: str
    resolution: str | None = None


async def _serialize(db: AsyncSession, r: UserReport) -> dict:
    # Resolve author / assignee names
    ids = {i for i in (r.author_id, r.assignee_id) if i}
    names: dict = {}
    if ids:
        rows = await db.execute(select(Agent.id, Agent.full_name).where(Agent.id.in_(ids)))
        names = {row.id: row.full_name for row in rows.all()}
    return {
        "id": str(r.id),
        "type": r.type,
        "subject": r.subject,
        "body": r.body,
        "context": r.context,
        "status": r.status,
        "author_id": str(r.author_id),
        "author_name": names.get(r.author_id),
        "assignee_id": str(r.assignee_id) if r.assignee_id else None,
        "assignee_name": names.get(r.assignee_id) if r.assignee_id else None,
        "resolution": r.resolution,
        "created_at": r.created_at,
        "updated_at": r.updated_at,
    }


@router.post("")
async def submit_report(
    body: ReportCreate,
    request: Request,
    author: Agent = Depends(require_capability("report.submit")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Role 3 submits a report up to Role 2."""
    if body.type not in VALID_TYPES:
        raise HTTPException(status_code=400, detail="Loại report không hợp lệ")

    row = UserReport(
        author_id=author.id,
        type=body.type,
        subject=body.subject.strip(),
        body=body.body,
        context=body.context,
        status="open",
    )
    if org_id is not None:
        row.organization_id = org_id
    db.add(row)
    await audit(
        db, author, "report.submit",
        target_type="user_report", target_id=None,
        meta={"type": body.type, "subject": row.subject},
        request=request,
    )
    await db.commit()
    await db.refresh(row)
    return await _serialize(db, row)


@router.get("")
async def list_reports(
    mine: bool = Query(default=False, description="Only reports authored by current user"),
    status: str | None = Query(default=None),
    current: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """List reports.

    Role 3 (agent): always mine=True (server-enforced).
    Role 2/1: can see all; 'mine' optional.
    """
    role = normalize_role(current.role)
    stmt = select(UserReport).order_by(UserReport.created_at.desc())
    if org_id is not None:
        stmt = stmt.where(UserReport.organization_id == org_id)

    if role == Role.AGENT or mine:
        stmt = stmt.where(UserReport.author_id == current.id)
    if status:
        if status not in VALID_STATUSES:
            raise HTTPException(status_code=400, detail="Status không hợp lệ")
        stmt = stmt.where(UserReport.status == status)

    result = await db.execute(stmt)
    rows = result.scalars().all()
    return [await _serialize(db, r) for r in rows]


@router.get("/{report_id}")
async def get_report(
    report_id: UUID,
    current: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(UserReport).where(UserReport.id == report_id)
    if org_id is not None:
        stmt = stmt.where(UserReport.organization_id == org_id)
    result = await db.execute(stmt)
    row = result.scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Không tìm thấy báo cáo")

    role = normalize_role(current.role)
    if role == Role.AGENT and row.author_id != current.id:
        raise HTTPException(status_code=403, detail="Không có quyền xem báo cáo này")
    return await _serialize(db, row)


@router.patch("/{report_id}/assign")
async def assign_report(
    report_id: UUID,
    request: Request,
    current: Agent = Depends(require_capability("report.handle_inbox")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Role 2 self-assigns. Auto-transitions open → in_progress."""
    stmt = select(UserReport).where(UserReport.id == report_id)
    if org_id is not None:
        stmt = stmt.where(UserReport.organization_id == org_id)
    result = await db.execute(stmt)
    row = result.scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Không tìm thấy báo cáo")

    row.assignee_id = current.id
    if row.status == "open":
        row.status = "in_progress"
    await audit(
        db, current, "report.assign",
        target_type="user_report", target_id=str(row.id),
        meta={"assignee_id": str(current.id)},
        request=request,
    )
    await db.commit()
    await db.refresh(row)
    return await _serialize(db, row)


@router.patch("/{report_id}/status")
async def update_report_status(
    report_id: UUID,
    body: ReportStatusUpdate,
    request: Request,
    current: Agent = Depends(require_capability("report.handle_inbox")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Resolve or dismiss a report — requires resolution text."""
    if body.status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail="Status không hợp lệ")
    if body.status in {"resolved", "dismissed"} and not (body.resolution and body.resolution.strip()):
        raise HTTPException(status_code=400, detail="Cần nhập lý do/giải pháp")

    stmt = select(UserReport).where(UserReport.id == report_id)
    if org_id is not None:
        stmt = stmt.where(UserReport.organization_id == org_id)
    result = await db.execute(stmt)
    row = result.scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Không tìm thấy báo cáo")

    old_status = row.status
    row.status = body.status
    if body.resolution is not None:
        row.resolution = body.resolution.strip()
    # Auto-set assignee if caller is taking action
    if row.assignee_id is None:
        row.assignee_id = current.id
    row.updated_at = datetime.now(timezone.utc)

    await audit(
        db, current, f"report.{body.status}",
        target_type="user_report", target_id=str(row.id),
        meta={"old_status": old_status, "new_status": body.status},
        request=request,
    )
    await db.commit()
    await db.refresh(row)
    return await _serialize(db, row)
