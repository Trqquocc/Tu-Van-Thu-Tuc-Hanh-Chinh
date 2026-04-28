from typing import Optional
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.conversation import Conversation
from app.models.message import Message
from app.models.visitor import Visitor
from app.models.widget_config import WidgetConfig


async def get_or_create_visitor(db: AsyncSession, session_id: str) -> Visitor:
    result = await db.execute(select(Visitor).where(Visitor.session_id == session_id))
    visitor = result.scalar_one_or_none()
    if not visitor:
        visitor = Visitor(session_id=session_id)
        db.add(visitor)
        await db.commit()
        await db.refresh(visitor)
    return visitor


async def get_or_create_conversation(
    db: AsyncSession, visitor: Visitor, channel_id: str | None = None
) -> tuple[Conversation, bool]:
    """Get active conversation or create new one for visitor. Returns (conversation, is_new)."""
    result = await db.execute(
        select(Conversation)
        .where(Conversation.visitor_id == visitor.id, Conversation.status.notin_(["closed", "spam"]))
        .order_by(Conversation.created_at.desc())
    )
    conv = result.scalar_one_or_none()
    if not conv:
        # Auto-assign to team disabled while Teams feature is hidden.
        conv = Conversation(
            visitor_id=visitor.id,
            status="bot",
            channel_id=channel_id or None,
        )
        db.add(conv)
        await db.commit()
        await db.refresh(conv)
        return conv, True
    if channel_id and not conv.channel_id:
        # Update channel_id on existing conversations missing it
        conv.channel_id = channel_id
        await db.commit()
        await db.refresh(conv)
    return conv, False


async def save_message(
    db: AsyncSession,
    conversation_id: UUID,
    sender_type: str,
    content: str,
    sender_id: UUID | None = None,
) -> Message:
    msg = Message(
        conversation_id=conversation_id,
        sender_type=sender_type,
        content=content,
        sender_id=sender_id,
    )
    db.add(msg)
    # Touch conversation.updated_at so the list sorts correctly
    conv = await db.get(Conversation, conversation_id)
    if conv:
        conv.updated_at = func.now()
    await db.commit()
    await db.refresh(msg)
    return msg


async def list_conversations(
    db: AsyncSession,
    status_filter: str | None = None,
    agent_id: UUID | None = None,
    visible_team_ids: list[UUID] | None = None,
    organization_id: Optional[UUID] = None,
) -> list[dict]:
    """List conversations with last message preview.

    If ``visible_team_ids`` is a list (possibly empty), apply the scoped-visibility
    rule: only conversations with ``assigned_team_id`` NULL or in the list are
    returned. Pass ``None`` to disable the filter (e.g. admin callers).

    If ``organization_id`` is set, only conversations whose channel belongs to
    that org are returned. Pass ``None`` for super_admin global view.
    """
    from app.models.agent import Agent  # noqa: F401  (kept for import side-effect)
    query = (
        select(Conversation)
        .options(
            selectinload(Conversation.visitor),
            selectinload(Conversation.assigned_agent),
            selectinload(Conversation.channel),
            selectinload(Conversation.assigned_team),
        )
    )
    if organization_id is not None:
        query = query.join(WidgetConfig, WidgetConfig.id == Conversation.channel_id).where(
            WidgetConfig.organization_id == organization_id
        )
    if status_filter:
        query = query.where(Conversation.status == status_filter)
    if agent_id:
        query = query.where(Conversation.assigned_agent_id == agent_id)
    if visible_team_ids is not None:
        if visible_team_ids:
            query = query.where(
                or_(
                    Conversation.assigned_team_id.is_(None),
                    Conversation.assigned_team_id.in_(visible_team_ids),
                )
            )
        else:
            # Agent belongs to no team → sees only unassigned conversations
            query = query.where(Conversation.assigned_team_id.is_(None))
    query = query.order_by(Conversation.updated_at.desc())

    result = await db.execute(query)
    conversations = result.scalars().all()

    items = []
    for conv in conversations:
        # Get last message
        last_msg_result = await db.execute(
            select(Message)
            .where(Message.conversation_id == conv.id)
            .order_by(Message.created_at.desc())
            .limit(1)
        )
        last_msg = last_msg_result.scalar_one_or_none()

        items.append({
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
            "visitor_avatar": conv.visitor.avatar_url,
            "last_message": last_msg.content[:100] if last_msg else None,
            "unread_count": 0,
            "visitor_labels": conv.visitor.labels or [],
            "channel_id": str(conv.channel_id) if conv.channel_id else None,
            "channel_name": conv.channel.channel_name if conv.channel else None,
        })
    return items


async def get_conversation_with_messages(
    db: AsyncSession, conversation_id: UUID
) -> Conversation | None:
    result = await db.execute(
        select(Conversation)
        .options(
            selectinload(Conversation.messages),
            selectinload(Conversation.visitor),
            selectinload(Conversation.assigned_agent),
            selectinload(Conversation.assigned_team),
        )
        .where(Conversation.id == conversation_id)
    )
    return result.scalar_one_or_none()


async def get_messages_paginated(
    db: AsyncSession, conversation_id: UUID, page: int = 1, page_size: int = 50
) -> tuple[list[Message], int]:
    # Count
    count_result = await db.execute(
        select(func.count()).where(Message.conversation_id == conversation_id)
    )
    total = count_result.scalar()

    # Fetch page
    offset = (page - 1) * page_size
    result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.asc())
        .offset(offset)
        .limit(page_size)
    )
    messages = result.scalars().all()
    return messages, total
