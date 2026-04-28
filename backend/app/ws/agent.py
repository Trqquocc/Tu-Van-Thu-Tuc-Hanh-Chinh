"""Agent dashboard WebSocket endpoint."""

import json
import logging
from typing import Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from app.database import async_session
from app.models.agent import Agent as AgentModel
from app.services.auth import decode_token
from app.services.conversation import save_message
from app.services.team_scope import conversation_broadcast_target_ids
from app.ws.manager import manager


async def _broadcast_for_conversation(db, conv_team_id, org_id: Optional[str], data: dict) -> None:
    """Send ``data`` to agents scoped to the conversation's team (or org)."""
    targets = await conversation_broadcast_target_ids(db, conv_team_id)
    if targets is None:
        await manager.broadcast_to_agents(data, org_id=org_id)
    else:
        await manager.broadcast_to_agent_ids(targets, data)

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

    # Resolve org_id from DB so broadcasts are scoped correctly.
    org_id_str: Optional[str] = None
    try:
        async with async_session() as db_auth:
            ar = await db_auth.execute(
                select(AgentModel.organization_id, AgentModel.role).where(AgentModel.id == agent_id)
            )
            row = ar.one_or_none()
            if row and row.role != "super_admin" and row.organization_id is not None:
                org_id_str = str(row.organization_id)
    except Exception:
        logger.exception("Failed to load org_id for agent %s", agent_id_str)

    await manager.connect_agent(agent_id_str, ws, org_id=org_id_str)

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
                        # Notify agents scoped to the conversation's team
                        await _broadcast_for_conversation(db, conv.assigned_team_id, org_id_str, {
                            "type": "conversation_updated",
                            "conversation_id": str(conv_id),
                            "status": "agent",
                            "assigned_agent_id": agent_id_str,
                        })

                if conv and conv.visitor:
                    # Forward to in-app widget visitor (built-in chat)
                    await manager.send_to_visitor(conv.visitor.session_id, {
                        "type": "message",
                        "sender_type": "agent",
                        "content": content,
                        "id": str(msg.id),
                    })

                    # If the conversation came from an external platform
                    # (facebook/zalo), also push the agent reply via the
                    # platform Send API so the end user receives it.
                    platform = conv.visitor.platform
                    ext_uid = conv.visitor.external_user_id
                    logger.info(
                        "Agent reply conv=%s platform=%s ext_uid=%s channel_id=%s",
                        conv_id, platform, ext_uid, conv.channel_id,
                    )
                    if platform and platform not in ("web", None):
                        try:
                            from sqlalchemy import select as _sel
                            from app.models.channel_integration import ChannelIntegration
                            from app.services.channels.dispatcher import dispatcher

                            async with async_session() as db2:
                                integration = None
                                if conv.channel_id is not None:
                                    ir = await db2.execute(
                                        _sel(ChannelIntegration).where(
                                            ChannelIntegration.channel_id == conv.channel_id,
                                            ChannelIntegration.platform == platform,
                                        )
                                    )
                                    integration = ir.scalar_one_or_none()
                                    logger.info(
                                        "Primary integration lookup channel_id=%s: %s",
                                        conv.channel_id,
                                        "FOUND" if integration else "NOT FOUND",
                                    )
                                if integration is None:
                                    # Fallback: find any active integration for this platform
                                    ir2 = await db2.execute(
                                        _sel(ChannelIntegration).where(
                                            ChannelIntegration.platform == platform,
                                            ChannelIntegration.status == "active",
                                        )
                                    )
                                    integration = ir2.scalars().first()
                                    logger.info(
                                        "Fallback integration lookup platform=%s: %s",
                                        platform,
                                        f"FOUND {integration.id}" if integration else "NOT FOUND",
                                    )
                            if integration and ext_uid:
                                logger.info(
                                    "Sending to %s: integration=%s recipient=%s",
                                    platform, integration.id, ext_uid,
                                )
                                await dispatcher.send(integration, ext_uid, content)
                                logger.info("Send to %s SUCCESS for conv=%s", platform, conv_id)
                            else:
                                logger.warning(
                                    "Cannot send to %s: integration=%s ext_uid=%s",
                                    platform, integration, ext_uid,
                                )
                        except Exception:
                            logger.exception(
                                "Failed to push agent reply to %s for conv %s",
                                platform, conv_id,
                            )

                # Look up agent name for broadcast
                agent_name = None
                async with async_session() as db_name:
                    from app.models.agent import Agent as AgentModel
                    from sqlalchemy import select as _sel2
                    _ar = await db_name.execute(
                        _sel2(AgentModel.full_name).where(AgentModel.id == agent_id)
                    )
                    _row = _ar.scalar_one_or_none()
                    if _row:
                        agent_name = _row

                # Broadcast to agents scoped to the conversation's team
                async with async_session() as db_bcast:
                    await _broadcast_for_conversation(
                        db_bcast,
                        conv.assigned_team_id if conv else None,
                        org_id_str,
                        {
                            "type": "new_message",
                            "conversation_id": conv_id,
                            "message": {
                                "id": str(msg.id),
                                "sender_type": "agent",
                                "sender_name": agent_name,
                                "content": content,
                                "created_at": str(msg.created_at),
                            },
                        },
                    )

    except WebSocketDisconnect:
        manager.disconnect_agent(agent_id_str)
    except Exception:
        logger.exception("Lỗi WebSocket agent %s", agent_id_str)
        manager.disconnect_agent(agent_id_str)
