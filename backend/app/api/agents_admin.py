"""Admin-only agent management endpoints: create, role change, toggle active, delete, reset password.

Enable/disable of Role 3 (agent) is also exposed to Role 2 (manager) via
``PATCH /{agent_id}/enabled`` — see permission_service.require_capability and
role check inside that handler.
"""

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.schemas.agent import AgentCreateRequest, AgentResetPasswordRequest, AgentRoleUpdateRequest
from app.services.audit import audit
from app.services.auth import get_current_agent, hash_password, require_admin
from app.services.org_context import get_current_org_id
from app.services.permissions import Role, normalize_role

router = APIRouter()

VALID_ROLES = {"agent", "manager", "admin"}


class AgentEnabledRequest(BaseModel):
    enabled: bool


def _serialize_agent(a: Agent) -> dict:
    return {
        "id": a.id,
        "email": a.email,
        "full_name": a.full_name,
        "role": a.role,
        "is_active": a.is_active,
        "avatar_url": a.avatar_url,
        "created_at": a.created_at,
    }


@router.post("")
async def create_agent(
    body: AgentCreateRequest,
    admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Create a new agent (admin only)."""
    if body.role not in VALID_ROLES:
        raise HTTPException(status_code=400, detail="Vai trò không hợp lệ (agent hoặc admin)")

    # Check email uniqueness
    existing = await db.execute(select(Agent).where(Agent.email == body.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Email đã tồn tại")

    agent = Agent(
        email=body.email,
        password_hash=hash_password(body.password),
        full_name=body.full_name,
        role=body.role,
    )
    # Assign to caller's org (super_admin in global view creates org-less agent — allowed)
    if org_id is not None:
        agent.organization_id = org_id
    db.add(agent)
    await db.commit()
    await db.refresh(agent)
    return _serialize_agent(agent)


@router.patch("/{agent_id}/enabled")
async def set_agent_enabled(
    agent_id: UUID,
    body: AgentEnabledRequest,
    request: Request,
    current: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Enable or disable an agent account.

    Role 1 (admin): can toggle any non-self.
    Role 2 (manager): can toggle only Role 3 (agent) targets.
    """
    if current.id == agent_id:
        raise HTTPException(status_code=400, detail="Không thể vô hiệu hoá chính mình")

    stmt = select(Agent).where(Agent.id == agent_id)
    if org_id is not None:
        stmt = stmt.where(Agent.organization_id == org_id)
    result = await db.execute(stmt)
    target = result.scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")

    current_role = normalize_role(current.role)
    target_role = normalize_role(target.role)

    if current_role == Role.ADMIN:
        pass  # full power
    elif current_role == Role.MANAGER:
        if target_role != Role.AGENT:
            raise HTTPException(status_code=403, detail="Chỉ có thể bật/tắt tài khoản nhân viên")
    else:
        raise HTTPException(status_code=403, detail="Không có quyền")

    old_value = target.is_active
    target.is_active = body.enabled
    await audit(
        db,
        current,
        "agent.enable" if body.enabled else "agent.disable",
        target_type="agent",
        target_id=str(target.id),
        meta={"old": old_value, "new": body.enabled, "target_role": target.role},
        request=request,
    )
    await db.commit()
    await db.refresh(target)
    return _serialize_agent(target)


@router.patch("/{agent_id}/role")
async def update_agent_role(
    agent_id: UUID,
    body: AgentRoleUpdateRequest,
    admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Change agent role (admin only). Cannot demote last admin."""
    if body.role not in VALID_ROLES:
        raise HTTPException(status_code=400, detail="Vai trò không hợp lệ")

    stmt = select(Agent).where(Agent.id == agent_id)
    if org_id is not None:
        stmt = stmt.where(Agent.organization_id == org_id)
    result = await db.execute(stmt)
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")

    # Prevent demoting last admin in this org
    if agent.role == "admin" and body.role != "admin":
        count_stmt = select(func.count(Agent.id)).where(Agent.role == "admin", Agent.is_active.is_(True))
        if org_id is not None:
            count_stmt = count_stmt.where(Agent.organization_id == org_id)
        count_result = await db.execute(count_stmt)
        if (count_result.scalar() or 0) <= 1:
            raise HTTPException(status_code=400, detail="Không thể hạ quyền admin cuối cùng")

    agent.role = body.role
    await db.commit()
    await db.refresh(agent)
    return _serialize_agent(agent)


@router.patch("/{agent_id}/toggle-active")
async def toggle_agent_active(
    agent_id: UUID,
    admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Activate/deactivate agent (admin only). Cannot deactivate self."""
    if admin.id == agent_id:
        raise HTTPException(status_code=400, detail="Không thể vô hiệu hóa chính mình")

    stmt = select(Agent).where(Agent.id == agent_id)
    if org_id is not None:
        stmt = stmt.where(Agent.organization_id == org_id)
    result = await db.execute(stmt)
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")

    agent.is_active = not agent.is_active
    await db.commit()
    await db.refresh(agent)
    return _serialize_agent(agent)


@router.delete("/{agent_id}")
async def delete_agent(
    agent_id: UUID,
    admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Delete agent (admin only). Cannot delete self."""
    if admin.id == agent_id:
        raise HTTPException(status_code=400, detail="Không thể xoá chính mình")

    stmt = select(Agent).where(Agent.id == agent_id)
    if org_id is not None:
        stmt = stmt.where(Agent.organization_id == org_id)
    result = await db.execute(stmt)
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")

    await db.delete(agent)
    await db.commit()
    return {"ok": True}


@router.patch("/{agent_id}/reset-password")
async def reset_agent_password(
    agent_id: UUID,
    body: AgentResetPasswordRequest,
    admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Reset agent password (admin only)."""
    if len(body.new_password) < 6:
        raise HTTPException(status_code=400, detail="Mật khẩu phải có ít nhất 6 ký tự")

    stmt = select(Agent).where(Agent.id == agent_id)
    if org_id is not None:
        stmt = stmt.where(Agent.organization_id == org_id)
    result = await db.execute(stmt)
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")

    agent.password_hash = hash_password(body.new_password)
    await db.commit()
    return {"ok": True}
