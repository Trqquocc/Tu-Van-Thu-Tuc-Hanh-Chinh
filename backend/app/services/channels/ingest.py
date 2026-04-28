"""Ingest pipeline for inbound platform messages.

Pulls a normalized InboundMessage, resolves Visitor/Conversation, saves the message,
broadcasts to agents, and (if conversation in 'bot' status) invokes Coze and replies
back via the platform Send API.
"""
import asyncio
import logging

from sqlalchemy import select

from app.database import async_session
from app.models.channel_integration import ChannelIntegration
from app.models.conversation import Conversation
from app.models.visitor import Visitor
from app.services.channels.base import InboundMessage
from app.services.channels.dispatcher import dispatcher
from app.services.channels.profile_sync import sync_new_visitor
from app.services.conversation import save_message
from app.services.team_scope import (
    conversation_broadcast_target_ids,
    resolve_auto_assigned_team,
)
from app.ws.manager import manager

logger = logging.getLogger(__name__)


async def _get_or_create_visitor(db, integration: ChannelIntegration, external_user_id: str) -> tuple[Visitor, bool]:
    r = await db.execute(
        select(Visitor).where(
            Visitor.platform == integration.platform,
            Visitor.external_user_id == external_user_id,
        )
    )
    v = r.scalar_one_or_none()
    if v:
        return v, False
    v = Visitor(
        session_id=f"{integration.platform}:{external_user_id}",
        platform=integration.platform,
        external_user_id=external_user_id,
        name=f"{integration.platform.capitalize()} #{external_user_id[:6]}",
    )
    db.add(v)
    await db.commit()
    await db.refresh(v)
    return v, True


async def _get_or_create_conversation(db, visitor: Visitor, integration: ChannelIntegration) -> tuple[Conversation, bool]:
    r = await db.execute(
        select(Conversation)
        .where(Conversation.visitor_id == visitor.id)
        .where(Conversation.status.notin_(["closed", "spam"]))
        .order_by(Conversation.created_at.desc())
    )
    conv = r.scalar_one_or_none()
    if conv:
        return conv, False
    # Auto-assign to team disabled while Teams feature is hidden.
    conv = Conversation(
        visitor_id=visitor.id,
        status="bot",
        source=integration.platform,
        channel_id=integration.channel_id,
        external_thread_id=visitor.external_user_id,
    )
    db.add(conv)
    await db.commit()
    await db.refresh(conv)
    return conv, True


async def ingest_inbound(
    integration: ChannelIntegration,
    msg: InboundMessage,
    org_id=None,
) -> None:
    """Process a single inbound platform message end-to-end.

    org_id: the owning organization UUID (string or UUID). Passed through to
    WS broadcasts so only agents of that org receive the events, and to
    get_active_coze_service so the correct bot is used.
    """
    org_id_str = str(org_id) if org_id is not None else None

    async with async_session() as db:
        visitor, visitor_new = await _get_or_create_visitor(db, integration, msg.external_user_id)
        conv, conv_new = await _get_or_create_conversation(db, visitor, integration)
        saved = await save_message(db, conv.id, sender_type="visitor", content=msg.text)

    # Background profile sync for new visitor
    if visitor_new:
        asyncio.create_task(sync_new_visitor(visitor.id, integration.id))

    # Broadcast to agents — shape must match frontend inbox handler.
    # Scope by the conversation's team (NULL team → org-wide) and by org.
    async with async_session() as db_bcast:
        targets = await conversation_broadcast_target_ids(db_bcast, conv.assigned_team_id)

    async def _send(payload: dict) -> None:
        if targets is None:
            await manager.broadcast_to_agents(payload, org_id=org_id_str)
        else:
            await manager.broadcast_to_agent_ids(targets, payload)

    if conv_new:
        await _send({
            "type": "new_conversation",
            "data": {
                "id": str(conv.id),
                "visitor_id": str(conv.visitor_id),
                "assigned_agent_id": None,
                "assigned_agent_name": None,
                "assigned_team_id": str(conv.assigned_team_id) if conv.assigned_team_id else None,
                "assigned_team_name": None,
                "status": conv.status,
                "source": integration.platform,
                "topic": None,
                "created_at": str(conv.created_at),
                "updated_at": str(conv.updated_at),
                "closed_at": None,
                "visitor_name": visitor.name,
                "last_message": msg.text[:100],
                "unread_count": 1,
                "visitor_labels": visitor.labels or [],
                "channel_id": str(conv.channel_id) if conv.channel_id else None,
                "channel_name": None,
            },
        })
    else:
        await _send({
            "type": "new_message",
            "conversation_id": str(conv.id),
            "message": {
                "id": str(saved.id),
                "sender_type": "visitor",
                "content": msg.text,
                "created_at": str(saved.created_at),
            },
        })

    # Bot reply if still in bot mode
    if conv.status == "bot":
        try:
            from app.services.coze import get_active_coze_service
            async with async_session() as db:
                service = await get_active_coze_service(db, organization_id=org_id)
            reply = await service.chat_sync(message=msg.text, user_id=str(visitor.id))
            if reply:
                async with async_session() as db:
                    await save_message(db, conv.id, sender_type="bot", content=reply)
                adapter = dispatcher.get(integration.platform)
                if adapter:
                    await adapter.send_message(integration, msg.external_user_id, reply)
        except Exception as e:
            logger.error("Bot reply failed for conv %s: %s", conv.id, e)
