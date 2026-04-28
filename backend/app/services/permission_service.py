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


async def load_overrides(
    db: AsyncSession,
    role: str = "agent",
    organization_id=None,
) -> dict[str, bool]:
    """Return {feature_key: enabled} for the given role row-set.

    When organization_id is provided, fetches both org-specific and global
    (NULL) rows and applies org-specific row as higher priority per key.
    """
    stmt = select(PermissionOverride.feature_key, PermissionOverride.enabled, PermissionOverride.organization_id).where(
        PermissionOverride.role == role
    )
    if organization_id is not None:
        stmt = stmt.where(
            (PermissionOverride.organization_id == organization_id)
            | (PermissionOverride.organization_id.is_(None))
        )
    rows = (await db.execute(stmt)).all()

    # Prefer org-specific row over global fallback per feature_key
    result: dict[str, bool] = {}
    global_vals: dict[str, bool] = {}
    for r in rows:
        if r.organization_id is None:
            global_vals[r.feature_key] = r.enabled
        else:
            result[r.feature_key] = r.enabled
    # Fill in globals only where no org-specific override exists
    for k, v in global_vals.items():
        if k not in result:
            result[k] = v
    return result


async def load_overrides_for_agent(db: AsyncSession, agent: Agent) -> dict[str, bool]:
    """Only Role 3 (agent) currently honours overrides — returns {} for others."""
    role = normalize_role(agent.role)
    if role == Role.AGENT:
        return await load_overrides(db, role="agent", organization_id=agent.organization_id)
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
    organization_id=None,
) -> PermissionOverride:
    """Insert or update a permission override row + write audit log.

    organization_id=None writes a global default (applies when no org-specific
    row exists). Pass org UUID to write an org-scoped override.
    """
    # Guard: reject unknown keys
    if role == "agent" and feature_key not in FEATURE_KEYS:
        raise HTTPException(status_code=400, detail=f"Feature key không hợp lệ: {feature_key}")
    if role == "manager_config" and feature_key not in MANAGER_CONFIG_KEYS:
        raise HTTPException(status_code=400, detail=f"Manager config key không hợp lệ: {feature_key}")

    stmt = select(PermissionOverride).where(
        PermissionOverride.role == role,
        PermissionOverride.feature_key == feature_key,
    )
    if organization_id is not None:
        stmt = stmt.where(PermissionOverride.organization_id == organization_id)
    else:
        stmt = stmt.where(PermissionOverride.organization_id.is_(None))
    result = await db.execute(stmt)
    row = result.scalar_one_or_none()
    old_value = row.enabled if row else None

    if row is None:
        row = PermissionOverride(
            role=role,
            feature_key=feature_key,
            enabled=enabled,
            updated_by=actor.id,
            organization_id=organization_id,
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


async def build_capability_response(
    db: AsyncSession,
    agent: Agent,
    acting_org_id=None,
) -> dict:
    """Payload for GET /api/me/capabilities."""
    role = normalize_role(agent.role)
    overrides = await load_overrides_for_agent(db, agent)
    return {
        "role": role.value,
        "organization_id": str(agent.organization_id) if agent.organization_id else None,
        "acting_org_id": str(acting_org_id) if acting_org_id else None,
        "capabilities": capability_map(role, overrides),
        "overrides": overrides,
    }
