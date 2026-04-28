import json
import logging
from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Manages WebSocket connections for visitors and agents."""

    def __init__(self):
        # session_id -> WebSocket
        self.visitor_connections: dict[str, WebSocket] = {}
        # agent_id (str) -> WebSocket
        self.agent_connections: dict[str, WebSocket] = {}
        # session_id -> connected_at timestamp (for live visitor tracking)
        self.visitor_connected_at: dict[str, str] = {}
        # agent_id (str) -> org_id (str | None)
        self.agent_org: dict[str, Optional[str]] = {}

    # -- Visitor connections --

    async def connect_visitor(self, session_id: str, ws: WebSocket):
        await ws.accept()
        self.visitor_connections[session_id] = ws
        self.visitor_connected_at[session_id] = datetime.now(timezone.utc).isoformat()
        logger.info("Khách kết nối: %s", session_id)
        # Notify agents about new live visitor
        await self.broadcast_to_agents({
            "type": "visitor_connected",
            "session_id": session_id,
        })

    async def disconnect_visitor(self, session_id: str):
        self.visitor_connections.pop(session_id, None)
        self.visitor_connected_at.pop(session_id, None)
        logger.info("Khách ngắt kết nối: %s", session_id)
        # Notify agents about visitor leaving
        await self.broadcast_to_agents({
            "type": "visitor_disconnected",
            "session_id": session_id,
        })

    async def send_to_visitor(self, session_id: str, data: dict):
        ws = self.visitor_connections.get(session_id)
        if ws:
            try:
                await ws.send_text(json.dumps(data, ensure_ascii=False, default=str))
            except Exception:
                await self.disconnect_visitor(session_id)

    # -- Agent connections --

    async def connect_agent(self, agent_id: str, ws: WebSocket, org_id: Optional[str] = None):
        await ws.accept()
        self.agent_connections[agent_id] = ws
        self.agent_org[agent_id] = org_id
        logger.info("Nhân viên kết nối: %s org=%s", agent_id, org_id)

    def disconnect_agent(self, agent_id: str):
        self.agent_connections.pop(agent_id, None)
        self.agent_org.pop(agent_id, None)
        logger.info("Nhân viên ngắt kết nối: %s", agent_id)

    async def send_to_agent(self, agent_id: str, data: dict):
        ws = self.agent_connections.get(agent_id)
        if ws:
            try:
                await ws.send_text(json.dumps(data, ensure_ascii=False, default=str))
            except Exception:
                self.disconnect_agent(agent_id)

    def get_live_visitor_sessions(self) -> dict[str, str]:
        """Return {session_id: connected_at} for all connected visitors."""
        return dict(self.visitor_connected_at)

    async def broadcast_to_agents(self, data: dict, org_id: Optional[str] = None):
        """Broadcast to agents.

        When org_id is provided, only sends to agents whose org matches.
        None org_id = send to ALL agents (legacy / super_admin global events).
        """
        disconnected = []
        payload = json.dumps(data, ensure_ascii=False, default=str)
        for agent_id, ws in self.agent_connections.items():
            if org_id is not None and self.agent_org.get(agent_id) != org_id:
                continue
            try:
                await ws.send_text(payload)
            except Exception:
                disconnected.append(agent_id)
        for agent_id in disconnected:
            self.disconnect_agent(agent_id)

    async def broadcast_to_agent_ids(self, agent_ids, data: dict) -> None:
        """Send ``data`` to a specific set of connected agents.

        Accepts any iterable of UUIDs / strings. Agents not currently connected
        are silently skipped — they'll pick up state on their next REST fetch.
        """
        targets = {str(a) for a in agent_ids}
        disconnected = []
        payload = json.dumps(data, ensure_ascii=False, default=str)
        for agent_id, ws in self.agent_connections.items():
            if agent_id not in targets:
                continue
            try:
                await ws.send_text(payload)
            except Exception:
                disconnected.append(agent_id)
        for agent_id in disconnected:
            self.disconnect_agent(agent_id)

    def _org_str(self, org_id) -> Optional[str]:
        """Normalise org_id to string or None."""
        if org_id is None:
            return None
        return str(org_id)


# Singleton instance
manager = ConnectionManager()
