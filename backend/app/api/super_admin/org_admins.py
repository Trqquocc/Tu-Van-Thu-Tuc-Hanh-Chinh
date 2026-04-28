"""Super-admin: manage org admin accounts (create, list, reset password)."""
from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.schemas.organization import AdminBrief, AdminOut, CreatedAdminResponse, OrgAdminCreate
from app.services.auth import require_super_admin
from app.services.organization_service import (
    create_org_admin,
    list_org_admins,
    reset_admin_password,
)

router = APIRouter()


@router.get("/{org_id}/admins", response_model=List[AdminOut])
async def list_admins(
    org_id: UUID,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    agents = await list_org_admins(db, org_id)
    return [AdminOut.model_validate(a) for a in agents]


@router.post("/{org_id}/admins", response_model=CreatedAdminResponse, status_code=201)
async def create_admin(
    org_id: UUID,
    body: OrgAdminCreate,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    agent, temp_password = await create_org_admin(db, org_id, body, actor)
    await db.commit()
    return CreatedAdminResponse(
        admin=AdminBrief(email=agent.email, full_name=agent.full_name),
        temp_password=temp_password,
    )


@router.post("/{org_id}/admins/{aid}/reset-password")
async def reset_password(
    org_id: UUID,
    aid: UUID,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    new_password = await reset_admin_password(db, aid, actor)
    await db.commit()
    return {"temp_password": new_password}
