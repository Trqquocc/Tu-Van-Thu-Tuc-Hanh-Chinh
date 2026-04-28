"""Authentication helpers — password hashing, JWT issue/decode, FastAPI deps.

JWT payload (post-multitenant):
  sub             : agent UUID
  org_id          : agent's home organization UUID, or None for super_admin global
  acting_org_id   : super_admin only — currently impersonated org UUID, else absent
  exp             : expiry timestamp

Helpers:
  create_access_token(agent)                       — normal login token
  create_access_token_with_acting(agent, org_id)   — super_admin impersonate token
  decode_token(token)                              — returns (agent_id, acting_org_id|None)
"""
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple
from uuid import UUID

import bcrypt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models.agent import Agent

security = HTTPBearer()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def _build_token(
    agent_id: UUID,
    org_id: Optional[UUID],
    acting_org_id: Optional[UUID],
) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expire_minutes)
    payload: dict = {"sub": str(agent_id), "exp": expire}
    if org_id is not None:
        payload["org_id"] = str(org_id)
    if acting_org_id is not None:
        payload["acting_org_id"] = str(acting_org_id)
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def create_access_token(agent_id_or_agent) -> str:
    """Issue a normal access token.

    Accepts either a UUID (legacy callers) or an Agent (preferred — embeds org_id).
    """
    if isinstance(agent_id_or_agent, Agent):
        agent = agent_id_or_agent
        return _build_token(agent.id, agent.organization_id, None)
    return _build_token(agent_id_or_agent, None, None)


def create_access_token_with_acting(agent: Agent, acting_org_id: Optional[UUID]) -> str:
    """Issue a token with optional `acting_org_id` for super_admin impersonate flow.

    Pass `acting_org_id=None` to exit impersonate.
    """
    return _build_token(agent.id, agent.organization_id, acting_org_id)


def decode_token(token: str) -> Tuple[UUID, Optional[UUID]]:
    """Return (agent_id, acting_org_id) — acting_org_id may be None."""
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
        agent_id_raw = payload.get("sub")
        if agent_id_raw is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token không hợp lệ")
        agent_id = UUID(agent_id_raw)
        acting_raw = payload.get("acting_org_id")
        acting_org_id = UUID(acting_raw) if acting_raw else None
        return agent_id, acting_org_id
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token không hợp lệ")


async def get_current_agent(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> Agent:
    agent_id, acting_org_id = decode_token(credentials.credentials)
    result = await db.execute(select(Agent).where(Agent.id == agent_id, Agent.is_active.is_(True)))
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Tài khoản không tồn tại")
    # Stash impersonate context on request — `org_context.get_current_org_id` reads it.
    request.state.acting_org_id = acting_org_id
    return agent


async def require_admin(agent: Agent = Depends(get_current_agent)) -> Agent:
    """Org-level admin OR super_admin. Used by legacy endpoints; new code prefers
    `require_capability(...)`."""
    if agent.role not in ("admin", "super_admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cần quyền quản trị viên")
    return agent


async def require_super_admin(agent: Agent = Depends(get_current_agent)) -> Agent:
    """Hard gate for /api/super-admin/* endpoints."""
    if agent.role != "super_admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Chỉ Quản trị hệ thống mới có quyền")
    return agent
