"""Visitors management API."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.visitor import Visitor
from app.models.conversation import Conversation
from app.services.auth import get_current_agent
from app.services.permission_service import require_capability
from app.models.agent import Agent
from app.ws.manager import manager

router = APIRouter()


class VisitorUpdateRequest(BaseModel):
    name: str | None = None
    type: str | None = None  # 'guest' | 'lead' | 'customer'
    phone: str | None = None
    email: str | None = None
    country: str | None = None
    city: str | None = None
    timezone: str | None = None
    gender: str | None = None
    birthday: str | None = None
    labels: list[str] | None = None
    notes: str | None = None
    avatar_url: str | None = None


class LabelRequest(BaseModel):
    label: str


class VisitorResponse(BaseModel):
    id: UUID
    session_id: str
    name: str | None
    type: str | None
    phone: str | None
    email: str | None
    country: str | None
    city: str | None
    timezone: str | None
    gender: str | None
    birthday: str | None
    labels: list[str]
    notes: str | None
    avatar_url: str | None

    model_config = {"from_attributes": True}


def _serialize_visitor(v: Visitor) -> dict:
    return {
        "id": v.id,
        "session_id": v.session_id,
        "name": v.name,
        "type": v.type or "guest",
        "phone": v.phone,
        "email": v.email,
        "country": v.country,
        "city": v.city,
        "timezone": v.timezone,
        "gender": v.gender,
        "birthday": v.birthday,
        "labels": v.labels or [],
        "notes": v.notes,
        "avatar_url": v.avatar_url,
        "created_at": v.created_at.isoformat() if v.created_at else None,
    }


@router.get("")
async def list_visitors(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    _agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """List visitors with pagination.

    # TODO Phase 03b: scope visitors by org via conversation join
    """
    offset = (page - 1) * page_size

    count_result = await db.execute(select(func.count()).select_from(Visitor))
    total = count_result.scalar()

    result = await db.execute(
        select(Visitor).order_by(Visitor.created_at.desc()).offset(offset).limit(page_size)
    )
    visitors = result.scalars().all()

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [_serialize_visitor(v) for v in visitors],
    }


@router.get("/live")
async def get_live_visitors(
    _agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Return currently connected visitors with their profile and active conversation info."""
    live_sessions = manager.get_live_visitor_sessions()
    if not live_sessions:
        return []

    session_ids = list(live_sessions.keys())
    result = await db.execute(select(Visitor).where(Visitor.session_id.in_(session_ids)))
    visitors = {v.session_id: v for v in result.scalars().all()}

    # Get active conversations for these visitors
    visitor_ids = [v.id for v in visitors.values()]
    conv_result = await db.execute(
        select(Conversation)
        .where(Conversation.visitor_id.in_(visitor_ids), Conversation.status.in_(["bot", "agent"]))
        .order_by(Conversation.updated_at.desc())
    )
    # Map visitor_id -> has active conversation
    active_convs: dict[str, bool] = {}
    for conv in conv_result.scalars().all():
        active_convs[str(conv.visitor_id)] = True

    items = []
    for sid in session_ids:
        v = visitors.get(sid)
        if not v:
            continue
        items.append({
            "id": str(v.id),
            "session_id": v.session_id,
            "name": v.name,
            "connected_at": live_sessions[sid],
            "has_active_chat": active_convs.get(str(v.id), False),
            "country": v.country,
            "city": v.city,
            "labels": v.labels or [],
        })

    return items


@router.get("/{visitor_id}")
async def get_visitor(
    visitor_id: UUID,
    _agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Get visitor details."""
    result = await db.execute(select(Visitor).where(Visitor.id == visitor_id))
    visitor = result.scalar_one_or_none()
    if not visitor:
        raise HTTPException(status_code=404, detail="Không tìm thấy khách")
    return _serialize_visitor(visitor)


@router.patch("/{visitor_id}")
async def update_visitor(
    visitor_id: UUID,
    body: VisitorUpdateRequest,
    _agent: Agent = Depends(require_capability("visitor.add_note")),
    db: AsyncSession = Depends(get_db),
):
    """Update visitor profile info (notes, labels, etc.)."""
    result = await db.execute(select(Visitor).where(Visitor.id == visitor_id))
    visitor = result.scalar_one_or_none()
    if not visitor:
        raise HTTPException(status_code=404, detail="Không tìm thấy khách")

    update_data = body.model_dump(exclude_none=True)
    for field, value in update_data.items():
        setattr(visitor, field, value)

    await db.commit()
    await db.refresh(visitor)
    return _serialize_visitor(visitor)


@router.post("/{visitor_id}/labels")
async def add_label(
    visitor_id: UUID,
    body: LabelRequest,
    _agent: Agent = Depends(require_capability("visitor.add_label")),
    db: AsyncSession = Depends(get_db),
):
    """Add a label to visitor."""
    result = await db.execute(select(Visitor).where(Visitor.id == visitor_id))
    visitor = result.scalar_one_or_none()
    if not visitor:
        raise HTTPException(status_code=404, detail="Không tìm thấy khách")

    current_labels: list = list(visitor.labels or [])
    label = body.label.strip()
    if label and label not in current_labels:
        current_labels.append(label)
        visitor.labels = current_labels
        await db.commit()
        await db.refresh(visitor)

    return {"labels": visitor.labels or []}


@router.delete("/{visitor_id}/labels/{label}")
async def remove_label(
    visitor_id: UUID,
    label: str,
    _agent: Agent = Depends(require_capability("visitor.add_label")),
    db: AsyncSession = Depends(get_db),
):
    """Remove a label from visitor."""
    result = await db.execute(select(Visitor).where(Visitor.id == visitor_id))
    visitor = result.scalar_one_or_none()
    if not visitor:
        raise HTTPException(status_code=404, detail="Không tìm thấy khách")

    current_labels: list = list(visitor.labels or [])
    if label in current_labels:
        current_labels.remove(label)
        visitor.labels = current_labels
        await db.commit()
        await db.refresh(visitor)

    return {"labels": visitor.labels or []}
