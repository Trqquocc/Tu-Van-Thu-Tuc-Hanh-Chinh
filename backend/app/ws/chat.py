"""Public chat WebSocket endpoint for visitors."""

import json
import logging

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from app.database import async_session
from app.models.conversation import Conversation
from app.services.conversation import get_or_create_visitor, get_or_create_conversation, save_message
from app.services.auto_label import auto_label_visitor
from app.services.coze import CozeService, get_active_coze_service
from app.services.team_scope import conversation_broadcast_target_ids
from app.ws.manager import manager


async def _broadcast_for_conversation(db, conv_team_id, org_id: str | None, data: dict) -> None:
    targets = await conversation_broadcast_target_ids(db, conv_team_id)
    if targets is None:
        await manager.broadcast_to_agents(data, org_id=org_id)
    else:
        await manager.broadcast_to_agent_ids(targets, data)

logger = logging.getLogger(__name__)
router = APIRouter()


@router.websocket("/ws/chat/{session_id}")
async def websocket_chat(ws: WebSocket, session_id: str, channel_id: str | None = Query(None)):
    await manager.connect_visitor(session_id, ws)

    try:
        # Per-connection CozeService resolved lazily on first message.
        # An "init" message from the test page may override it with custom credentials.
        service: CozeService | None = None

        # Resolve org_id for scoping WS broadcasts to the correct org.
        conv_org_id: str | None = None
        async with async_session() as db:
            visitor = await get_or_create_visitor(db, session_id)
            conversation, is_new = await get_or_create_conversation(db, visitor, channel_id=channel_id)
            conv_id = conversation.id
            # Coze conversation created lazily after service is resolved
            coze_conv_id = conversation.coze_conversation_id

            # Notify agents about new conversation so it appears in inbox
            if is_new:
                # Load channel relationship for channel_name + organization_id
                from sqlalchemy.orm import selectinload
                from app.models.conversation import Conversation as ConvModel
                result = await db.execute(
                    select(ConvModel)
                    .options(selectinload(ConvModel.channel))
                    .where(ConvModel.id == conv_id)
                )
                fresh_conv = result.scalar_one()
                if fresh_conv.channel and fresh_conv.channel.organization_id:
                    conv_org_id = str(fresh_conv.channel.organization_id)
                await manager.broadcast_to_agents({
                    "type": "new_conversation",
                    "data": {
                        "id": str(fresh_conv.id),
                        "visitor_id": str(fresh_conv.visitor_id),
                        "assigned_agent_id": None,
                        "assigned_agent_name": None,
                        "status": fresh_conv.status,
                        "topic": fresh_conv.topic,
                        "created_at": str(fresh_conv.created_at),
                        "updated_at": str(fresh_conv.updated_at),
                        "closed_at": None,
                        "visitor_name": visitor.name or f"Khách #{session_id[:8]}",
                        "last_message": None,
                        "unread_count": 0,
                        "visitor_labels": visitor.labels or [],
                        "channel_id": str(fresh_conv.channel_id) if fresh_conv.channel_id else None,
                        "channel_name": fresh_conv.channel.channel_name if fresh_conv.channel else None,
                    },
                }, org_id=conv_org_id)

        # If conv_org_id wasn't resolved (existing conversation), load it now.
        if conv_org_id is None and conversation.channel_id is not None:
            from app.models.widget_config import WidgetConfig
            async with async_session() as db_org:
                r = await db_org.execute(
                    select(WidgetConfig.organization_id).where(WidgetConfig.id == conversation.channel_id)
                )
                row = r.scalar_one_or_none()
                if row:
                    conv_org_id = str(row)

        while True:
            raw = await ws.receive_text()
            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                continue

            # Handle init message: test session sends custom bot credentials before chatting
            if data.get("type") == "init":
                bot_id = data.get("bot_id", "").strip()
                pat = data.get("pat", "").strip()
                if bot_id and pat:
                    service = CozeService(bot_id=bot_id, personal_token=pat)
                    logger.info("Test session %s using custom bot_id=%s", session_id, bot_id)
                continue

            if data.get("type") != "message":
                continue

            content = data.get("content", "").strip()
            if not content:
                continue

            # Resolve per-connection service on first real message (scoped by org)
            if service is None:
                async with async_session() as db:
                    service = await get_active_coze_service(db, organization_id=conv_org_id)

            # Create Coze conversation lazily after service is resolved
            if not coze_conv_id:
                coze_conv_id = await service.create_conversation()
                if coze_conv_id:
                    async with async_session() as db:
                        result = await db.execute(select(Conversation).where(Conversation.id == conv_id))
                        conv = result.scalar_one()
                        conv.coze_conversation_id = coze_conv_id
                        await db.commit()

            # Save visitor message, auto-classify, and notify agents
            async with async_session() as db:
                msg = await save_message(db, conv_id, "visitor", content, visitor.id)

                # Auto-label based on message content (rule-based classifier).
                # Staff can remove incorrect labels via the visitor profile UI.
                added_label = await auto_label_visitor(db, visitor.id, content)

                # Reload conversation to get the freshest team assignment
                # before scoping the broadcast audience.
                result = await db.execute(select(Conversation).where(Conversation.id == conv_id))
                conversation = result.scalar_one()

                await _broadcast_for_conversation(db, conversation.assigned_team_id, conv_org_id, {
                    "type": "new_message",
                    "conversation_id": str(conv_id),
                    "message": {
                        "id": str(msg.id),
                        "sender_type": "visitor",
                        "content": content,
                        "created_at": str(msg.created_at),
                    },
                    "auto_label_added": added_label,
                })

            # If bot mode, stream response from the per-connection service
            if conversation.status == "bot":
                await manager.send_to_visitor(session_id, {"type": "typing", "sender_type": "bot"})

                full_response = []
                async for chunk in service.chat_stream(content, session_id, coze_conv_id):
                    full_response.append(chunk)
                    await manager.send_to_visitor(session_id, {
                        "type": "stream",
                        "sender_type": "bot",
                        "content": chunk,
                    })

                bot_text = "".join(full_response)
                if bot_text:
                    async with async_session() as db:
                        bot_msg = await save_message(db, conv_id, "bot", bot_text)

                    await manager.send_to_visitor(session_id, {
                        "type": "message",
                        "sender_type": "bot",
                        "content": bot_text,
                        "id": str(bot_msg.id),
                    })

                    async with async_session() as db_bcast:
                        await _broadcast_for_conversation(
                            db_bcast,
                            conversation.assigned_team_id,
                            conv_org_id,
                            {
                                "type": "new_message",
                                "conversation_id": str(conv_id),
                                "message": {
                                    "id": str(bot_msg.id),
                                    "sender_type": "bot",
                                    "content": bot_text,
                                    "created_at": str(bot_msg.created_at),
                                },
                            },
                        )
                else:
                    logger.warning(
                        "Bot không trả về nội dung cho session=%s conv_id=%s coze_conv_id=%s. "
                        "Kiểm tra Coze bot_id và PAT token trong cấu hình.",
                        session_id, conv_id, coze_conv_id,
                    )

    except WebSocketDisconnect:
        await manager.disconnect_visitor(session_id)
    except Exception:
        logger.exception("Lỗi WebSocket chat cho session %s", session_id)
        await manager.disconnect_visitor(session_id)
