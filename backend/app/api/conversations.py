from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.agent import Agent
from app.models.agent_team import AgentTeam
from app.models.conversation import Conversation
from app.models.widget_config import WidgetConfig
from app.schemas.conversation import ConversationDetailResponse, ConversationResponse
from app.services.auth import get_current_agent
from app.services.conversation import get_conversation_with_messages, list_conversations
from app.services.org_context import get_current_org_id
from app.services.permission_service import require_capability
from app.services.team_scope import (
    agent_team_ids,
    conversation_broadcast_target_ids,
)
from app.ws.manager import manager

router = APIRouter()


class TopicRequest(BaseModel):
    topic: str


class AssignTeamRequest(BaseModel):
    team_id: UUID | None = None  # None → unassign team


async def _scoped_broadcast(db, conv_team_id, payload: dict) -> None:
    """Broadcast ``payload`` only to agents who should see the conversation.

    When the conversation has a team, send to team members + admins; otherwise
    use the open broadcast (backwards compatible with untenanted conversations).
    """
    targets = await conversation_broadcast_target_ids(db, conv_team_id)
    if targets is None:
        await manager.broadcast_to_agents(payload)
    else:
        await manager.broadcast_to_agent_ids(targets, payload)


@router.get("", response_model=list[ConversationResponse])
async def get_conversations(
    status_filter: str | None = Query(None, alias="status"),
    agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    # Team-scoped visibility temporarily disabled — everyone sees all
    # conversations until the Teams feature is re-enabled (see
    # frontend/src/config/feature-flags.ts TEAMS_ENABLED).
    _ = agent  # kept for future re-scoping
    items = await list_conversations(db, status_filter=status_filter, visible_team_ids=None, organization_id=org_id)
    return items


async def _assert_conv_org(conv: Conversation, org_id: Optional[UUID]) -> None:
    """Raise 404 if org_id is set and the conversation's channel belongs to a different org."""
    if org_id is None:
        return
    if conv.channel and conv.channel.organization_id != org_id:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")


@router.get("/{conversation_id}", response_model=ConversationDetailResponse)
async def get_conversation(
    conversation_id: UUID,
    agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    conv = await get_conversation_with_messages(db, conversation_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
    await _assert_conv_org(conv, org_id)

    # Build agent name lookup for messages sent by agents
    agent_ids = {m.sender_id for m in conv.messages if m.sender_type == "agent" and m.sender_id}
    agent_names: dict = {}
    if agent_ids:
        from sqlalchemy import select as _sel
        rows = await db.execute(_sel(Agent.id, Agent.full_name).where(Agent.id.in_(agent_ids)))
        agent_names = {row.id: row.full_name for row in rows}

    return {
        "id": conv.id,
        "visitor_id": conv.visitor_id,
        "assigned_agent_id": conv.assigned_agent_id,
        "assigned_agent_name": conv.assigned_agent.full_name if conv.assigned_agent else None,
        "assigned_team_id": str(conv.assigned_team_id) if conv.assigned_team_id else None,
        "assigned_team_name": conv.assigned_team.name if conv.assigned_team else None,
        "status": conv.status,
        "source": conv.source or "web",
        "topic": conv.topic,
        "created_at": conv.created_at,
        "updated_at": conv.updated_at,
        "closed_at": conv.closed_at,
        "visitor_name": conv.visitor.name or f"Khách #{str(conv.visitor.session_id)[:8]}",
        "messages": [
            {
                "id": m.id,
                "sender_type": m.sender_type,
                "sender_name": agent_names.get(m.sender_id) if m.sender_type == "agent" else None,
                "content": m.content,
                "created_at": m.created_at,
            }
            for m in conv.messages
        ],
    }


@router.patch("/{conversation_id}/topic")
async def set_topic(
    conversation_id: UUID,
    body: TopicRequest,
    agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Set or update conversation topic."""
    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.channel)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
    await _assert_conv_org(conv, org_id)

    conv.topic = body.topic.strip() or None
    await db.commit()
    return {"topic": conv.topic}


class AssignRequest(BaseModel):
    agent_id: UUID | None = None  # If None, assign to current agent


@router.patch("/{conversation_id}/assign")
async def assign_conversation(
    conversation_id: UUID,
    body: AssignRequest | None = None,
    agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Assign conversation to an agent. If agent_id not provided, assign to current agent."""
    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.channel)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
    await _assert_conv_org(conv, org_id)
    if conv.status == "closed":
        raise HTTPException(status_code=400, detail="Hội thoại đã đóng")

    target_agent_id = (body.agent_id if body and body.agent_id else None) or agent.id

    # Resolve target agent
    if target_agent_id != agent.id:
        target_result = await db.execute(select(Agent).where(Agent.id == target_agent_id))
        target_agent = target_result.scalar_one_or_none()
        if not target_agent:
            raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")
    else:
        target_agent = agent

    conv.status = "agent"
    conv.assigned_agent_id = target_agent.id
    await db.commit()

    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.visitor)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one()

    await manager.send_to_visitor(conv.visitor.session_id, {
        "type": "status_change",
        "status": "agent",
    })
    await _scoped_broadcast(db, conv.assigned_team_id, {
        "type": "conversation_updated",
        "conversation_id": str(conversation_id),
        "status": "agent",
        "assigned_agent_id": str(target_agent.id),
        "assigned_agent_name": target_agent.full_name,
    })

    return {"message": "Đã phân công hội thoại", "assigned_agent_name": target_agent.full_name}


@router.patch("/{conversation_id}/assign-team")
async def assign_conversation_team(
    conversation_id: UUID,
    body: AssignTeamRequest,
    agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Assign the conversation to a team (or ``null`` to unassign).

    Broadcasts to the previous team + the new team + admins so every side
    updates its list in real time (previous members must lose the row).
    """
    r = await db.execute(
        select(Conversation).options(selectinload(Conversation.channel)).where(Conversation.id == conversation_id)
    )
    conv = r.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
    await _assert_conv_org(conv, org_id)

    previous_team_id = conv.assigned_team_id
    new_team_name: str | None = None
    if body.team_id is not None:
        tr = await db.execute(select(AgentTeam).where(AgentTeam.id == body.team_id))
        team = tr.scalar_one_or_none()
        if not team:
            raise HTTPException(status_code=404, detail="Không tìm thấy nhóm")
        conv.assigned_team_id = team.id
        new_team_name = team.name
    else:
        conv.assigned_team_id = None

    await db.commit()

    payload = {
        "type": "conversation_updated",
        "conversation_id": str(conversation_id),
        "assigned_team_id": str(conv.assigned_team_id) if conv.assigned_team_id else None,
        "assigned_team_name": new_team_name,
    }
    # Notify the new audience
    await _scoped_broadcast(db, conv.assigned_team_id, payload)
    # Notify the previous audience so removed members drop the row; skip when
    # membership didn't actually change or when it was already unassigned.
    if previous_team_id and previous_team_id != conv.assigned_team_id:
        removal = {
            "type": "conversation_deleted",
            "conversation_id": str(conversation_id),
            "reason": "team_reassigned",
        }
        prev_targets = await conversation_broadcast_target_ids(db, previous_team_id)
        if prev_targets is not None:
            await manager.broadcast_to_agent_ids(prev_targets, removal)

    return {
        "assigned_team_id": str(conv.assigned_team_id) if conv.assigned_team_id else None,
        "assigned_team_name": new_team_name,
    }


@router.patch("/{conversation_id}/return-to-bot")
async def return_to_bot(
    conversation_id: UUID,
    agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.channel)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
    await _assert_conv_org(conv, org_id)

    conv.status = "bot"
    conv.assigned_agent_id = None
    await db.commit()

    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.visitor)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one()

    await manager.send_to_visitor(conv.visitor.session_id, {"type": "status_change", "status": "bot"})
    await _scoped_broadcast(db, conv.assigned_team_id, {
        "type": "conversation_updated",
        "conversation_id": str(conversation_id),
        "status": "bot",
        "assigned_agent_id": None,
        "assigned_agent_name": None,
    })

    return {"message": "Đã trả hội thoại về bot"}


@router.patch("/{conversation_id}/close")
async def close_conversation(
    conversation_id: UUID,
    agent: Agent = Depends(require_capability("conversation.close")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.channel)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
    await _assert_conv_org(conv, org_id)

    conv.status = "closed"
    conv.closed_at = datetime.now(timezone.utc)
    await db.commit()

    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.visitor)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one()

    await manager.send_to_visitor(conv.visitor.session_id, {"type": "status_change", "status": "closed"})
    await _scoped_broadcast(db, conv.assigned_team_id, {
        "type": "conversation_updated",
        "conversation_id": str(conversation_id),
        "status": "closed",
    })

    return {"message": "Đã đóng hội thoại"}


@router.patch("/{conversation_id}/mark-spam")
async def mark_spam(
    conversation_id: UUID,
    agent: Agent = Depends(require_capability("conversation.mark_spam")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Mark conversation as spam."""
    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.channel)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
    await _assert_conv_org(conv, org_id)

    conv.status = "spam"
    conv.assigned_agent_id = None
    await db.commit()

    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.visitor)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one()

    await _scoped_broadcast(db, conv.assigned_team_id, {
        "type": "conversation_updated",
        "conversation_id": str(conversation_id),
        "status": "spam",
        "assigned_agent_id": None,
        "assigned_agent_name": None,
    })

    return {"message": "Đã đánh dấu spam"}


@router.patch("/{conversation_id}/unmark-spam")
async def unmark_spam(
    conversation_id: UUID,
    agent: Agent = Depends(require_capability("conversation.mark_spam")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Remove spam mark, return to bot."""
    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.channel)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
    await _assert_conv_org(conv, org_id)
    if conv.status != "spam":
        raise HTTPException(status_code=400, detail="Hội thoại không phải spam")

    conv.status = "bot"
    await db.commit()

    await _scoped_broadcast(db, conv.assigned_team_id, {
        "type": "conversation_updated",
        "conversation_id": str(conversation_id),
        "status": "bot",
    })

    return {"message": "Đã bỏ đánh dấu spam"}


@router.patch("/{conversation_id}/reopen")
async def reopen_conversation(
    conversation_id: UUID,
    agent: Agent = Depends(require_capability("conversation.reopen")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Reopen a closed or spam conversation, return to bot."""
    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.channel)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
    await _assert_conv_org(conv, org_id)
    if conv.status not in ("closed", "spam"):
        raise HTTPException(status_code=400, detail="Chỉ mở lại hội thoại đã đóng hoặc spam")

    conv.status = "bot"
    conv.closed_at = None
    conv.assigned_agent_id = None
    await db.commit()

    await _scoped_broadcast(db, conv.assigned_team_id, {
        "type": "conversation_updated",
        "conversation_id": str(conversation_id),
        "status": "bot",
        "assigned_agent_id": None,
        "assigned_agent_name": None,
    })

    return {"message": "Đã mở lại hội thoại"}


@router.delete("/{conversation_id}")
async def delete_conversation(
    conversation_id: UUID,
    agent: Agent = Depends(require_capability("conversation.hard_delete")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Delete a conversation and its messages (admin only — capability is admin-gated)."""
    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.channel)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
    await _assert_conv_org(conv, org_id)

    # Capture team id BEFORE deletion so we know who to notify
    conv_team_id = conv.assigned_team_id

    # Delete messages first
    from app.models.message import Message
    await db.execute(select(Message).where(Message.conversation_id == conversation_id))
    from sqlalchemy import delete
    await db.execute(delete(Message).where(Message.conversation_id == conversation_id))
    await db.execute(delete(Conversation).where(Conversation.id == conversation_id))
    await db.commit()

    await _scoped_broadcast(db, conv_team_id, {
        "type": "conversation_deleted",
        "conversation_id": str(conversation_id),
    })

    return {"message": "Đã xóa hội thoại"}
