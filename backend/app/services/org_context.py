"""Organization context resolution for the current request.

Used by every list/detail endpoint to scope DB queries to the caller's org.

Resolution rules:
- super_admin with `acting_org_id` set in JWT  → returns that UUID  (impersonating)
- super_admin without acting_org_id            → returns None       (global view)
- non super_admin                              → returns agent.organization_id

`None` means "no org filter" — only super_admin in global view should ever
receive None. Service layer must NOT skip the org filter for non-super_admin
even if this returns None (defensive — non-super_admin without org_id is a
data integrity bug).
"""
from __future__ import annotations

from typing import Optional
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status

from app.models.agent import Agent
from app.services.auth import get_current_agent


async def get_current_org_id(
    request: Request,
    agent: Agent = Depends(get_current_agent),
) -> Optional[UUID]:
    """FastAPI dependency — returns the org UUID to scope queries by, or None.

    None = unscoped global view (super_admin only). Non-super_admin agents are
    rejected here if their record has no organization_id, since that indicates
    a data bug and we'd rather 500 than leak across orgs.
    """
    acting_org_id: Optional[UUID] = getattr(request.state, "acting_org_id", None)

    if agent.role == "super_admin":
        # super_admin: acting_org_id may be set (impersonating) or None (global)
        return acting_org_id

    # All other roles MUST be tied to an org.
    if agent.organization_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản không thuộc đơn vị nào — liên hệ quản trị viên",
        )
    return agent.organization_id
