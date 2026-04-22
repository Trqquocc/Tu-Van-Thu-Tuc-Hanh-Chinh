"""Permission override management API (Role 1 + Role 2 only)."""
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.models.permission_override import PermissionOverride
from app.services.permission_service import require_capability, upsert_override
from app.services.permissions import FEATURE_KEYS, MANAGER_CONFIG_KEYS

router = APIRouter()


class OverridePatch(BaseModel):
    role: str            # 'agent' | 'manager_config'
    feature_key: str
    enabled: bool


@router.get("/overrides")
async def list_overrides(
    role: str = "agent",
    _agent: Agent = Depends(require_capability("permission.manage_role3")),
    db: AsyncSession = Depends(get_db),
):
    """List current overrides for a role + the static label dict so UI can render."""
    result = await db.execute(
        select(PermissionOverride).where(PermissionOverride.role == role)
    )
    rows = result.scalars().all()

    # Include agent names of last updaters to show "Cập nhật lần cuối"
    updater_ids = {r.updated_by for r in rows if r.updated_by}
    updater_map: dict = {}
    if updater_ids:
        agents_result = await db.execute(
            select(Agent.id, Agent.full_name).where(Agent.id.in_(updater_ids))
        )
        updater_map = {a.id: a.full_name for a in agents_result.all()}

    labels = FEATURE_KEYS if role == "agent" else MANAGER_CONFIG_KEYS
    items = [
        {
            "feature_key": r.feature_key,
            "label": labels.get(r.feature_key, r.feature_key),
            "enabled": r.enabled,
            "updated_at": r.updated_at,
            "updated_by_name": updater_map.get(r.updated_by),
        }
        for r in rows
    ]
    return {"role": role, "items": items}


@router.patch("/overrides")
async def patch_override(
    body: OverridePatch,
    request: Request,
    agent: Agent = Depends(require_capability("permission.manage_role3")),
    db: AsyncSession = Depends(get_db),
):
    """Upsert a single override row + audit."""
    row = await upsert_override(
        db,
        role=body.role,
        feature_key=body.feature_key,
        enabled=body.enabled,
        actor=agent,
        request=request,
    )
    return {
        "feature_key": row.feature_key,
        "role": row.role,
        "enabled": row.enabled,
        "updated_at": row.updated_at,
    }
