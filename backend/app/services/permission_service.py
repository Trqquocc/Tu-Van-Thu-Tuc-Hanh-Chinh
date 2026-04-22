"""PermissionService — load/update overrides + FastAPI dependency helpers.

This module glues the static registry (services/permissions.py) with the
database and FastAPI request lifecycle.
"""
from __future__ import annotations

from typing import Callable

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.models.permission_override import PermissionOverride
from app.services.audit import audit
from app.services.auth import get_current_agent
from app.services.permissions import (
    FEATURE_KEYS,
    MANAGER_CONFIG_KEYS,
    Role,
    capability_map,
    has_capability,
    normalize_role,
)


async def load_overrides(db: AsyncSession, role: str = "agent") -> dict[str, bool]:
    """Return {feature_key: enabled} for the given role row-set."""
    result = await db.execute(
        select(PermissionOverride.feature_key, PermissionOverride.enabled).where(
            PermissionOverride.role == role
        )
    )
    rows = result.all()
    return {r.feature_key: r.enabled for r in rows}


async def load_overrides_for_agent(db: AsyncSession, agent: Agent) -> dict[str, bool]:
    """Only Role 3 (agent) currently honours overrides — returns {} for others."""
    role = normalize_role(agent.role)
    if role == Role.AGENT:
        return await load_overrides(db, role="agent")
    return {}


def require_capability(key: str) -> Callable:
    """Build a FastAPI dependency that enforces the capability on the request."""

    async def _dep(
        agent: Agent = Depends(get_current_agent),
        db: AsyncSession = Depends(get_db),
    ) -> Agent:
        role = normalize_role(agent.role)
        overrides = await load_overrides_for_agent(db, agent)
        if not has_capability(role, key, overrides):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Không có quyền thực hiện thao tác này",
            )
        return agent

    return _dep


async def upsert_override(
    db: AsyncSession,
    role: str,
    feature_key: str,
    enabled: bool,
    actor: Agent,
    request: Request | None = None,
) -> PermissionOverride:
    """Insert or update a permission override row + write audit log."""
    # Guard: reject unknown keys
    if role == "agent" and feature_key not in FEATURE_KEYS:
        raise HTTPException(status_code=400, detail=f"Feature key không hợp lệ: {feature_key}")
    if role == "manager_config" and feature_key not in MANAGER_CONFIG_KEYS:
        raise HTTPException(status_code=400, detail=f"Manager config key không hợp lệ: {feature_key}")

    result = await db.execute(
        select(PermissionOverride).where(
            PermissionOverride.role == role, PermissionOverride.feature_key == feature_key
        )
    )
    row = result.scalar_one_or_none()
    old_value = row.enabled if row else None

    if row is None:
        row = PermissionOverride(
            role=role, feature_key=feature_key, enabled=enabled, updated_by=actor.id
        )
        db.add(row)
    else:
        row.enabled = enabled
        row.updated_by = actor.id

    await audit(
        db,
        actor,
        "permission.toggle",
        target_type="permission_override",
        target_id=f"{role}:{feature_key}",
        meta={"old": old_value, "new": enabled, "role": role, "feature_key": feature_key},
        request=request,
    )
    await db.commit()
    await db.refresh(row)
    return row


async def build_capability_response(db: AsyncSession, agent: Agent) -> dict:
    """Payload for GET /api/me/capabilities."""
    role = normalize_role(agent.role)
    overrides = await load_overrides_for_agent(db, agent)
    return {
        "role": role.value,
        "capabilities": capability_map(role, overrides),
        "overrides": overrides,
    }
