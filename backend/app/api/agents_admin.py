"""Admin-only agent management endpoints: create, role change, toggle active, delete, reset password."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.schemas.agent import AgentCreateRequest, AgentResetPasswordRequest, AgentRoleUpdateRequest
from app.services.auth import hash_password, require_admin

router = APIRouter()

VALID_ROLES = {"agent", "admin"}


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
    db.add(agent)
    await db.commit()
    await db.refresh(agent)
    return _serialize_agent(agent)


@router.patch("/{agent_id}/role")
async def update_agent_role(
    agent_id: UUID,
    body: AgentRoleUpdateRequest,
    admin: Agent = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Change agent role (admin only). Cannot demote last admin."""
    if body.role not in VALID_ROLES:
        raise HTTPException(status_code=400, detail="Vai trò không hợp lệ")

    result = await db.execute(select(Agent).where(Agent.id == agent_id))
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")

    # Prevent demoting last admin
    if agent.role == "admin" and body.role != "admin":
        count_result = await db.execute(
            select(func.count(Agent.id)).where(Agent.role == "admin", Agent.is_active.is_(True))
        )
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
    db: AsyncSession = Depends(get_db),
):
    """Activate/deactivate agent (admin only). Cannot deactivate self."""
    if admin.id == agent_id:
        raise HTTPException(status_code=400, detail="Không thể vô hiệu hóa chính mình")

    result = await db.execute(select(Agent).where(Agent.id == agent_id))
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
    db: AsyncSession = Depends(get_db),
):
    """Delete agent (admin only). Cannot delete self."""
    if admin.id == agent_id:
        raise HTTPException(status_code=400, detail="Không thể xoá chính mình")

    result = await db.execute(select(Agent).where(Agent.id == agent_id))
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
    db: AsyncSession = Depends(get_db),
):
    """Reset agent password (admin only)."""
    if len(body.new_password) < 6:
        raise HTTPException(status_code=400, detail="Mật khẩu phải có ít nhất 6 ký tự")

    result = await db.execute(select(Agent).where(Agent.id == agent_id))
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")

    agent.password_hash = hash_password(body.new_password)
    await db.commit()
    return {"ok": True}
