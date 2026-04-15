from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.agent import Agent
from app.models.conversation import Conversation
from app.schemas.conversation import ConversationDetailResponse, ConversationResponse
from app.services.auth import get_current_agent
from app.services.conversation import get_conversation_with_messages, list_conversations
from app.ws.manager import manager

router = APIRouter()


class TopicRequest(BaseModel):
    topic: str


@router.get("", response_model=list[ConversationResponse])
async def get_conversations(
    status_filter: str | None = Query(None, alias="status"),
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    items = await list_conversations(db, status_filter=status_filter)
    return items


@router.get("/{conversation_id}", response_model=ConversationDetailResponse)
async def get_conversation(
    conversation_id: UUID,
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    conv = await get_conversation_with_messages(db, conversation_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")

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
    db: AsyncSession = Depends(get_db),
):
    """Set or update conversation topic."""
    result = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")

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
    db: AsyncSession = Depends(get_db),
):
    """Assign conversation to an agent. If agent_id not provided, assign to current agent."""
    result = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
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
    await manager.broadcast_to_agents({
        "type": "conversation_updated",
        "conversation_id": str(conversation_id),
        "status": "agent",
        "assigned_agent_id": str(target_agent.id),
        "assigned_agent_name": target_agent.full_name,
    })

    return {"message": "Đã phân công hội thoại", "assigned_agent_name": target_agent.full_name}


@router.patch("/{conversation_id}/return-to-bot")
async def return_to_bot(
    conversation_id: UUID,
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")

    conv.status = "bot"
    conv.assigned_agent_id = None
    await db.commit()

    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.visitor)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one()

    await manager.send_to_visitor(conv.visitor.session_id, {"type": "status_change", "status": "bot"})
    await manager.broadcast_to_agents({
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
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")

    conv.status = "closed"
    conv.closed_at = datetime.now(timezone.utc)
    await db.commit()

    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.visitor)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one()

    await manager.send_to_visitor(conv.visitor.session_id, {"type": "status_change", "status": "closed"})
    await manager.broadcast_to_agents({
        "type": "conversation_updated",
        "conversation_id": str(conversation_id),
        "status": "closed",
    })

    return {"message": "Đã đóng hội thoại"}


@router.patch("/{conversation_id}/mark-spam")
async def mark_spam(
    conversation_id: UUID,
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Mark conversation as spam."""
    result = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")

    conv.status = "spam"
    conv.assigned_agent_id = None
    await db.commit()

    result = await db.execute(
        select(Conversation).options(selectinload(Conversation.visitor)).where(Conversation.id == conversation_id)
    )
    conv = result.scalar_one()

    await manager.broadcast_to_agents({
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
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Remove spam mark, return to bot."""
    result = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
    if conv.status != "spam":
        raise HTTPException(status_code=400, detail="Hội thoại không phải spam")

    conv.status = "bot"
    await db.commit()

    await manager.broadcast_to_agents({
        "type": "conversation_updated",
        "conversation_id": str(conversation_id),
        "status": "bot",
    })

    return {"message": "Đã bỏ đánh dấu spam"}


@router.patch("/{conversation_id}/reopen")
async def reopen_conversation(
    conversation_id: UUID,
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Reopen a closed or spam conversation, return to bot."""
    result = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")
    if conv.status not in ("closed", "spam"):
        raise HTTPException(status_code=400, detail="Chỉ mở lại hội thoại đã đóng hoặc spam")

    conv.status = "bot"
    conv.closed_at = None
    conv.assigned_agent_id = None
    await db.commit()

    await manager.broadcast_to_agents({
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
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Delete a conversation and its messages."""
    result = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")

    # Delete messages first
    from app.models.message import Message
    await db.execute(select(Message).where(Message.conversation_id == conversation_id))
    from sqlalchemy import delete
    await db.execute(delete(Message).where(Message.conversation_id == conversation_id))
    await db.execute(delete(Conversation).where(Conversation.id == conversation_id))
    await db.commit()

    await manager.broadcast_to_agents({
        "type": "conversation_deleted",
        "conversation_id": str(conversation_id),
    })

    return {"message": "Đã xóa hội thoại"}
