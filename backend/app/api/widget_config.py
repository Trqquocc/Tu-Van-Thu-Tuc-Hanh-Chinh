
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.models.widget_config import WidgetConfig
from app.schemas.widget_config import (
    WidgetConfigCreate,
    WidgetConfigPublicResponse,
    WidgetConfigResponse,
    WidgetConfigUpdate,
)
from app.services.auth import get_current_agent, require_admin
from app.services.org_context import get_current_org_id

router = APIRouter()


# ---------------------------------------------------------------------------
# Public endpoint — returns the active widget config (used by the chat widget)
# ---------------------------------------------------------------------------
@router.get("", response_model=WidgetConfigPublicResponse)
async def get_active_widget_config(db: AsyncSession = Depends(get_db)):
    """Public endpoint — returns the first active widget configuration."""
    result = await db.execute(
        select(WidgetConfig).where(WidgetConfig.is_active.is_(True)).limit(1)
    )
    config = result.scalar_one_or_none()
    if not config:
        # Auto-create a default config so the widget always works
        config = WidgetConfig()
        db.add(config)
        await db.commit()
        await db.refresh(config)
    return config


# ---------------------------------------------------------------------------
# Public single-channel GET — returns config by id for widget with channel_id param
# ---------------------------------------------------------------------------
@router.get("/public/{config_id}", response_model=WidgetConfigPublicResponse)
async def get_public_widget_config_by_id(
    config_id: str,
    db: AsyncSession = Depends(get_db),
):
    """Public endpoint — returns a specific widget config by id (no auth)."""
    result = await db.execute(select(WidgetConfig).where(WidgetConfig.id == config_id))
    config = result.scalar_one_or_none()
    if not config:
        raise HTTPException(status_code=404, detail="Không tìm thấy kênh")
    return config


# ---------------------------------------------------------------------------
# Agent endpoint — list channel names for filtering
# ---------------------------------------------------------------------------
@router.get("/channels")
async def list_channel_names(
    _agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """List channel names (id + channel_name) for any authenticated agent."""
    stmt = (
        select(WidgetConfig.id, WidgetConfig.channel_name)
        .where(WidgetConfig.is_active.is_(True))
    )
    if org_id is not None:
        stmt = stmt.where(WidgetConfig.organization_id == org_id)
    stmt = stmt.order_by(WidgetConfig.channel_name)
    result = await db.execute(stmt)
    return [{"id": str(row.id), "channel_name": row.channel_name} for row in result.all()]


# ---------------------------------------------------------------------------
# Admin CRUD — manage multiple channels
# ---------------------------------------------------------------------------
@router.get("/list", response_model=list[WidgetConfigResponse])
async def list_channels(
    admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """List all channels (widget configs)."""
    stmt = select(WidgetConfig).order_by(WidgetConfig.updated_at.desc())
    if org_id is not None:
        stmt = stmt.where(WidgetConfig.organization_id == org_id)
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("/create", response_model=WidgetConfigResponse, status_code=201)
async def create_channel(
    body: WidgetConfigCreate,
    admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Create a new channel."""
    data = body.model_dump()
    if org_id is not None:
        data["organization_id"] = org_id
    config = WidgetConfig(**data)
    db.add(config)
    await db.commit()
    await db.refresh(config)
    return config


@router.get("/{config_id}", response_model=WidgetConfigResponse)
async def get_channel(
    config_id: str,
    admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Get a single channel by ID."""
    stmt = select(WidgetConfig).where(WidgetConfig.id == config_id)
    if org_id is not None:
        stmt = stmt.where(WidgetConfig.organization_id == org_id)
    result = await db.execute(stmt)
    config = result.scalar_one_or_none()
    if not config:
        raise HTTPException(status_code=404, detail="Không tìm thấy kênh")
    return config


@router.put("/{config_id}", response_model=WidgetConfigResponse)
async def update_channel(
    config_id: str,
    body: WidgetConfigUpdate,
    admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Update a channel by ID."""
    stmt = select(WidgetConfig).where(WidgetConfig.id == config_id)
    if org_id is not None:
        stmt = stmt.where(WidgetConfig.organization_id == org_id)
    result = await db.execute(stmt)
    config = result.scalar_one_or_none()
    if not config:
        raise HTTPException(status_code=404, detail="Không tìm thấy kênh")

    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(config, field, value)

    await db.commit()
    await db.refresh(config)
    return config


@router.delete("/{config_id}", status_code=204)
async def delete_channel(
    config_id: str,
    admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Delete a channel by ID."""
    stmt = select(WidgetConfig).where(WidgetConfig.id == config_id)
    if org_id is not None:
        stmt = stmt.where(WidgetConfig.organization_id == org_id)
    result = await db.execute(stmt)
    config = result.scalar_one_or_none()
    if not config:
        raise HTTPException(status_code=404, detail="Không tìm thấy kênh")

    await db.delete(config)
    await db.commit()


# ---------------------------------------------------------------------------
# Legacy PUT endpoint (backward-compat) — updates the active config
# ---------------------------------------------------------------------------
@router.put("", response_model=WidgetConfigResponse)
async def update_active_widget_config(
    body: WidgetConfigUpdate,
    admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Update the active widget config (legacy single-config endpoint)."""
    stmt = select(WidgetConfig).where(WidgetConfig.is_active.is_(True))
    if org_id is not None:
        stmt = stmt.where(WidgetConfig.organization_id == org_id)
    stmt = stmt.limit(1)
    result = await db.execute(stmt)
    config = result.scalar_one_or_none()
    if not config:
        config = WidgetConfig()
        if org_id is not None:
            config.organization_id = org_id
        db.add(config)
        await db.commit()
        await db.refresh(config)

    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(config, field, value)

    await db.commit()
    await db.refresh(config)
    return config
