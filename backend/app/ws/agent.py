"""Agent dashboard WebSocket endpoint."""

import json
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.database import async_session
from app.services.auth import decode_token
from app.services.conversation import save_message
from app.ws.manager import manager

logger = logging.getLogger(__name__)
router = APIRouter()


@router.websocket("/ws/agent")
async def websocket_agent(ws: WebSocket, token: str = ""):
    """Agent WS: authenticate via token query param, receive/send messages."""
    try:
        agent_id = decode_token(token)
    except Exception:
        await ws.close(code=4001, reason="Token không hợp lệ")
        return

    agent_id_str = str(agent_id)
    await manager.connect_agent(agent_id_str, ws)

    try:
        while True:
            raw = await ws.receive_text()
            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                continue

            msg_type = data.get("type")

            # Agent sends a message to a conversation
            if msg_type == "message":
                conv_id = data.get("conversation_id")
                content = data.get("content", "").strip()
                if not conv_id or not content:
                    continue

                async with async_session() as db:
                    msg = await save_message(db, conv_id, "agent", content, agent_id)

                    # Find visitor session_id for this conversation
                    from sqlalchemy import select
                    from sqlalchemy.orm import selectinload
                    from app.models.conversation import Conversation

                    result = await db.execute(
                        select(Conversation)
                        .options(selectinload(Conversation.visitor))
                        .where(Conversation.id == conv_id)
                    )
                    conv = result.scalar_one_or_none()

                    # Auto-assign: if conversation is in "bot" mode,
                    # automatically switch to "agent" mode so bot stops replying
                    if conv and conv.status == "bot":
                        conv.status = "agent"
                        conv.assigned_agent_id = agent_id
                        await db.commit()
                        await db.refresh(conv)

                        # Notify visitor about agent takeover
                        if conv.visitor:
                            await manager.send_to_visitor(conv.visitor.session_id, {
                                "type": "status_change",
                                "status": "agent",
                            })
                        # Notify all agents about conversation status change
                        await manager.broadcast_to_agents({
                            "type": "conversation_updated",
                            "conversation_id": str(conv_id),
                            "status": "agent",
                            "assigned_agent_id": agent_id_str,
                        })

                if conv and conv.visitor:
                    # Forward to visitor
                    await manager.send_to_visitor(conv.visitor.session_id, {
                        "type": "message",
                        "sender_type": "agent",
                        "content": content,
                        "id": str(msg.id),
                    })

                # Broadcast to other agents
                await manager.broadcast_to_agents({
                    "type": "new_message",
                    "conversation_id": conv_id,
                    "message": {
                        "id": str(msg.id),
                        "sender_type": "agent",
                        "content": content,
                        "created_at": str(msg.created_at),
                    },
                })

    except WebSocketDisconnect:
        manager.disconnect_agent(agent_id_str)
    except Exception:
        logger.exception("Lỗi WebSocket agent %s", agent_id_str)
        manager.disconnect_agent(agent_id_str)
