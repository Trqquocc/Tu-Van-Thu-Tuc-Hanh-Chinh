"""Super-admin: impersonate an org (issue acting_org_id JWT) and exit."""
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.models.organization import Organization
from app.schemas.organization import ImpersonateOut, OrganizationBriefOut
from app.services.audit import audit
from app.services.auth import create_access_token_with_acting, require_super_admin

router = APIRouter()


@router.post("/{org_id}", response_model=ImpersonateOut)
async def impersonate_org(
    org_id: UUID,
    request: Request,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    """Issue a new JWT with acting_org_id set to the requested org."""
    result = await db.execute(
        select(Organization).where(
            Organization.id == org_id,
            Organization.deleted_at.is_(None),
        )
    )
    org = result.scalar_one_or_none()
    if org is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy đơn vị hoặc đơn vị đã bị xóa",
        )

    token = create_access_token_with_acting(actor, org_id)
    await audit(
        db, actor, "org.impersonate.start",
        target_type="organization",
        target_id=str(org_id),
        meta={"org_name": org.name},
        request=request,
    )
    await db.commit()

    return ImpersonateOut(
        access_token=token,
        acting_org=OrganizationBriefOut.model_validate(org),
    )


@router.post("/exit")
async def exit_impersonate(
    request: Request,
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    """Drop acting_org_id — return to global super_admin view."""
    token = create_access_token_with_acting(actor, None)
    await audit(
        db, actor, "org.impersonate.exit",
        request=request,
    )
    await db.commit()
    return {"access_token": token, "token_type": "bearer"}
