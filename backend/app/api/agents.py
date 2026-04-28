"""Agents management API."""

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.agent import Agent
from app.models.conversation import Conversation
from app.models.message import Message
from app.models.visitor import Visitor
from app.services.auth import get_current_agent
from app.services.org_context import get_current_org_id
from app.services.permissions import Role, normalize_role

router = APIRouter()


class AgentUpdateRequest(BaseModel):
    full_name: str | None = None
    avatar_url: str | None = None


def _serialize_agent(a: Agent) -> dict:
    return {
        "id": a.id,
        "email": a.email,
        "full_name": a.full_name,
        "role": a.role,
        "is_active": a.is_active,
        "avatar_url": a.avatar_url,
        "created_at": a.created_at,
    }


@router.get("")
async def list_agents(
    role: Optional[str] = Query(default=None, description="Filter by role: agent|manager|admin"),
    current: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """List agents with optional role filter.

    Role 2 (manager) is restricted: can only list Role 3 (agent) regardless of filter.
    """
    current_role = normalize_role(current.role)

    stmt = select(Agent).order_by(Agent.created_at.asc())
    if org_id is not None:
        stmt = stmt.where(Agent.organization_id == org_id)
    if current_role == Role.MANAGER:
        # Manager only sees Role 3
        stmt = stmt.where(Agent.role == "agent")
    elif role:
        if role not in {"agent", "manager", "admin"}:
            raise HTTPException(status_code=400, detail="Role filter không hợp lệ")
        stmt = stmt.where(Agent.role == role)

    result = await db.execute(stmt)
    agents = result.scalars().all()
    return [_serialize_agent(a) for a in agents]


@router.get("/activity-log")
async def get_activity_log(
    agent_id: Optional[UUID] = Query(default=None),
    current: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Return recent agent message activities (latest 50 messages sent by agents).

    Optionally filter by agent_id. Role 2 (manager) can only view Role 3 targets.
    """
    # Manager scope check — block viewing non-agent targets
    if agent_id is not None:
        current_role = normalize_role(current.role)
        if current_role == Role.MANAGER:
            target_q = await db.execute(select(Agent.role).where(Agent.id == agent_id))
            target_role = target_q.scalar_one_or_none()
            if target_role != "agent":
                raise HTTPException(status_code=403, detail="Không có quyền xem hoạt động này")
    # Build query: messages -> conversations -> visitors, agents
    stmt = (
        select(
            Message.id,
            Message.sender_id,
            Message.content,
            Message.created_at,
            Agent.full_name.label("agent_name"),
            Visitor.name.label("visitor_name"),
            Visitor.session_id.label("visitor_session_id"),
        )
        .join(Agent, Agent.id == Message.sender_id)
        .join(Conversation, Conversation.id == Message.conversation_id)
        .join(Visitor, Visitor.id == Conversation.visitor_id)
        .where(Message.sender_type == "agent")
    )

    if agent_id is not None:
        stmt = stmt.where(Message.sender_id == agent_id)

    stmt = stmt.order_by(Message.created_at.desc()).limit(50)

    result = await db.execute(stmt)
    rows = result.all()

    return [
        {
            "id": row.id,
            "agent_id": row.sender_id,
            "agent_name": row.agent_name or "",
            "customer": row.visitor_name or f"Khách #{str(row.visitor_session_id)[:8]}",
            "snippet": (row.content or "")[:100],
            "timestamp": row.created_at,
        }
        for row in rows
    ]


@router.get("/{agent_id}/stats")
async def get_agent_stats(
    agent_id: UUID,
    _agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Return performance stats for a specific agent."""
    stmt = select(Agent).where(Agent.id == agent_id)
    if org_id is not None:
        stmt = stmt.where(Agent.organization_id == org_id)
    agent_check = await db.execute(stmt)
    if not agent_check.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Không tìm thấy agent")

    # Count messages sent by this agent
    replies_result = await db.execute(
        select(func.count(Message.id)).where(
            Message.sender_type == "agent",
            Message.sender_id == agent_id,
        )
    )
    replies = replies_result.scalar() or 0

    # Count conversations assigned to this agent
    participated_result = await db.execute(
        select(func.count(Conversation.id)).where(
            Conversation.assigned_agent_id == agent_id
        )
    )
    participated = participated_result.scalar() or 0

    # Count closed conversations assigned to this agent
    closed_result = await db.execute(
        select(func.count(Conversation.id)).where(
            Conversation.assigned_agent_id == agent_id,
            Conversation.status == "closed",
        )
    )
    closed = closed_result.scalar() or 0

    return {
        "replies": replies,
        "participated": participated,
        "closed": closed,
    }


@router.get("/{agent_id}")
async def get_agent(
    agent_id: UUID,
    _agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Get agent detail."""
    stmt = select(Agent).where(Agent.id == agent_id)
    if org_id is not None:
        stmt = stmt.where(Agent.organization_id == org_id)
    result = await db.execute(stmt)
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Không tìm thấy agent")
    return _serialize_agent(agent)


@router.get("/{agent_id}/conversations")
async def get_agent_conversations(
    agent_id: UUID,
    _agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Get conversations assigned to this agent."""
    # Verify agent is in scope before returning their conversations
    agent_stmt = select(Agent).where(Agent.id == agent_id)
    if org_id is not None:
        agent_stmt = agent_stmt.where(Agent.organization_id == org_id)
    agent_check = await db.execute(agent_stmt)
    if not agent_check.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Không tìm thấy agent")

    result = await db.execute(
        select(Conversation)
        .options(selectinload(Conversation.visitor))
        .where(Conversation.assigned_agent_id == agent_id)
        .order_by(Conversation.updated_at.desc())
    )
    conversations = result.scalars().all()

    return [
        {
            "id": c.id,
            "visitor_id": c.visitor_id,
            "visitor_name": c.visitor.name or f"Khách #{str(c.visitor.session_id)[:8]}",
            "status": c.status,
            "topic": c.topic,
            "created_at": c.created_at,
            "updated_at": c.updated_at,
        }
        for c in conversations
    ]


@router.patch("/{agent_id}")
async def update_agent(
    agent_id: UUID,
    body: AgentUpdateRequest,
    current_agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Update agent profile. Agents can only update their own profile unless admin."""
    if current_agent.role != "admin" and current_agent.id != agent_id:
        raise HTTPException(status_code=403, detail="Không có quyền cập nhật agent khác")

    result = await db.execute(select(Agent).where(Agent.id == agent_id))
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Không tìm thấy agent")

    update_data = body.model_dump(exclude_none=True)
    for field, value in update_data.items():
        setattr(agent, field, value)

    await db.commit()
    await db.refresh(agent)
    return _serialize_agent(agent)
