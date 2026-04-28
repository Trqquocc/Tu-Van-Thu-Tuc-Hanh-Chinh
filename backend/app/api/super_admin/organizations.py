"""Super-admin: Organization CRUD + lock/unlock/soft-delete/restore."""
from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.schemas.organization import (
    CreatedOrgResponse,
    CreatedAdminInfo,
    OrganizationCreate,
    OrganizationOut,
    OrganizationPatch,
)
from app.services.auth import require_super_admin
from app.services.organization_service import (
    create_org_with_admin,
    get_org_with_counts,
    list_orgs,
    lock_org,
    patch_org,
    restore_org,
    soft_delete_org,
    unlock_org,
)

router = APIRouter()


def _to_org_out(org, counts: dict | None = None) -> OrganizationOut:
    data = OrganizationOut.model_validate(org)
    if counts:
        data.agents_count = counts.get("agents_count")
        data.channels_count = counts.get("channels_count")
        data.conversations_count = counts.get("conversations_count")
    return data


@router.get("/", response_model=List[OrganizationOut])
async def list_organizations(
    include_deleted: bool = False,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    orgs = await list_orgs(db, include_deleted=include_deleted)
    return [_to_org_out(o) for o in orgs]


@router.post("/", response_model=CreatedOrgResponse, status_code=status.HTTP_201_CREATED)
async def create_organization(
    body: OrganizationCreate,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    org, admin_agent, temp_password = await create_org_with_admin(db, body, actor)
    await db.commit()
    await db.refresh(org)
    return CreatedOrgResponse(
        org=_to_org_out(org),
        admin=CreatedAdminInfo(
            email=admin_agent.email,
            full_name=admin_agent.full_name,
            temp_password=temp_password,
        ),
    )


@router.get("/{org_id}", response_model=OrganizationOut)
async def get_organization(
    org_id: UUID,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    org, counts = await get_org_with_counts(db, org_id)
    return _to_org_out(org, counts)


@router.patch("/{org_id}", response_model=OrganizationOut)
async def update_organization(
    org_id: UUID,
    body: OrganizationPatch,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    org = await patch_org(db, org_id, body, actor)
    await db.commit()
    await db.refresh(org)
    return _to_org_out(org)


@router.post("/{org_id}/lock", response_model=OrganizationOut)
async def lock_organization(
    org_id: UUID,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    org = await lock_org(db, org_id, actor)
    await db.commit()
    await db.refresh(org)
    return _to_org_out(org)


@router.post("/{org_id}/unlock", response_model=OrganizationOut)
async def unlock_organization(
    org_id: UUID,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    org = await unlock_org(db, org_id, actor)
    await db.commit()
    await db.refresh(org)
    return _to_org_out(org)


@router.delete("/{org_id}", response_model=OrganizationOut)
async def delete_organization(
    org_id: UUID,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    org = await soft_delete_org(db, org_id, actor)
    await db.commit()
    await db.refresh(org)
    return _to_org_out(org)


@router.post("/{org_id}/restore", response_model=OrganizationOut)
async def restore_organization(
    org_id: UUID,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    org = await restore_org(db, org_id, actor)
    await db.commit()
    await db.refresh(org)
    return _to_org_out(org)
