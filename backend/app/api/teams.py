"""Agent Team (Nhóm nhân viên) management API.

- List/get endpoints are available to any authenticated agent.
- Create/update/delete and membership mutations require admin role.
"""
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.agent import Agent
from app.models.agent_team import AgentTeam, AgentTeamMember
from app.models.channel_team import ChannelTeam
from app.models.widget_config import WidgetConfig
from app.services.auth import get_current_agent, require_admin
from app.services.org_context import get_current_org_id

router = APIRouter()


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------


class TeamCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=500)


class TeamUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=500)


class TeamMembersRequest(BaseModel):
    agent_ids: list[UUID]


class TeamChannelsRequest(BaseModel):
    channel_ids: list[UUID]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _serialize_team(team: AgentTeam, member_count: int) -> dict:
    return {
        "id": str(team.id),
        "name": team.name,
        "description": team.description,
        "is_default": bool(team.is_default),
        "member_count": member_count,
        "created_at": team.created_at.isoformat() if team.created_at else None,
        "updated_at": team.updated_at.isoformat() if team.updated_at else None,
    }


def _serialize_channel(link: ChannelTeam) -> dict:
    c = link.channel
    return {
        "id": str(link.id),
        "channel_id": str(c.id),
        "channel_name": c.channel_name,
        "header_title": c.header_title,
        "is_active": bool(c.is_active),
    }


def _serialize_member(member: AgentTeamMember) -> dict:
    a = member.agent
    return {
        "id": str(member.id),
        "agent_id": str(a.id),
        "email": a.email,
        "full_name": a.full_name,
        "role": a.role,
        "avatar_url": a.avatar_url,
        "joined_at": member.joined_at.isoformat() if member.joined_at else None,
    }


# Shared team-scope helpers (agent_team_ids, team_agent_ids, ...) live in
# app/services/team_scope.py so WS and conversations modules can reuse them
# without importing this router module.


# ---------------------------------------------------------------------------
# CRUD endpoints
# ---------------------------------------------------------------------------


@router.get("")
async def list_teams(
    _agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """List all teams with member counts."""
    stmt = select(AgentTeam).order_by(AgentTeam.name)
    if org_id is not None:
        stmt = stmt.where(AgentTeam.organization_id == org_id)
    r = await db.execute(stmt)
    teams = r.scalars().all()

    # Counts in a single query
    r2 = await db.execute(
        select(AgentTeamMember.team_id, func.count(AgentTeamMember.id)).group_by(
            AgentTeamMember.team_id
        )
    )
    counts = {row[0]: row[1] for row in r2.all()}

    return [_serialize_team(t, counts.get(t.id, 0)) for t in teams]


@router.post("", status_code=201)
async def create_team(
    body: TeamCreateRequest,
    _admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    name = body.name.strip()
    # Check uniqueness within org
    dup_stmt = select(AgentTeam).where(AgentTeam.name == name)
    if org_id is not None:
        dup_stmt = dup_stmt.where(AgentTeam.organization_id == org_id)
    existing = await db.execute(dup_stmt)
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Tên nhóm đã tồn tại")

    team = AgentTeam(name=name, description=(body.description or None))
    if org_id is not None:
        team.organization_id = org_id
    db.add(team)
    await db.commit()
    await db.refresh(team)
    return _serialize_team(team, 0)


@router.get("/{team_id}")
async def get_team(
    team_id: UUID,
    _agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(AgentTeam)
        .options(
            selectinload(AgentTeam.members).selectinload(AgentTeamMember.agent),
            selectinload(AgentTeam.channel_links).selectinload(ChannelTeam.channel),
        )
        .where(AgentTeam.id == team_id)
    )
    if org_id is not None:
        stmt = stmt.where(AgentTeam.organization_id == org_id)
    r = await db.execute(stmt)
    team = r.scalar_one_or_none()
    if not team:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhóm")

    return {
        **_serialize_team(team, len(team.members)),
        "members": [_serialize_member(m) for m in team.members],
        "channels": [_serialize_channel(link) for link in team.channel_links],
    }


@router.patch("/{team_id}")
async def update_team(
    team_id: UUID,
    body: TeamUpdateRequest,
    _admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(AgentTeam).where(AgentTeam.id == team_id)
    if org_id is not None:
        stmt = stmt.where(AgentTeam.organization_id == org_id)
    r = await db.execute(stmt)
    team = r.scalar_one_or_none()
    if not team:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhóm")

    if body.name is not None:
        new_name = body.name.strip()
        if new_name != team.name:
            dup_stmt = select(AgentTeam).where(AgentTeam.name == new_name, AgentTeam.id != team_id)
            if org_id is not None:
                dup_stmt = dup_stmt.where(AgentTeam.organization_id == org_id)
            dup = await db.execute(dup_stmt)
            if dup.scalar_one_or_none():
                raise HTTPException(status_code=409, detail="Tên nhóm đã tồn tại")
            team.name = new_name
    if body.description is not None:
        team.description = body.description or None

    await db.commit()
    await db.refresh(team)

    count_r = await db.execute(
        select(func.count()).select_from(AgentTeamMember).where(AgentTeamMember.team_id == team_id)
    )
    return _serialize_team(team, count_r.scalar() or 0)


@router.delete("/{team_id}")
async def delete_team(
    team_id: UUID,
    _admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(AgentTeam).where(AgentTeam.id == team_id)
    if org_id is not None:
        stmt = stmt.where(AgentTeam.organization_id == org_id)
    r = await db.execute(stmt)
    team = r.scalar_one_or_none()
    if not team:
        raise HTTPException(status_code=404, detail="Không tìm thấy phòng ban")
    if team.is_default:
        raise HTTPException(
            status_code=400,
            detail="Không thể xóa phòng ban mặc định của đơn vị",
        )
    await db.delete(team)
    await db.commit()
    return {"message": "Đã xóa phòng ban"}


# ---------------------------------------------------------------------------
# Membership mutations
# ---------------------------------------------------------------------------


@router.post("/{team_id}/members", status_code=201)
async def add_team_members(
    team_id: UUID,
    body: TeamMembersRequest,
    _admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    # Validate team is in scope
    team_stmt = select(AgentTeam).where(AgentTeam.id == team_id)
    if org_id is not None:
        team_stmt = team_stmt.where(AgentTeam.organization_id == org_id)
    r = await db.execute(team_stmt)
    if not r.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Không tìm thấy nhóm")

    if not body.agent_ids:
        return {"added": 0}

    # Validate agents exist + active
    ar = await db.execute(
        select(Agent.id).where(Agent.id.in_(body.agent_ids), Agent.is_active.is_(True))
    )
    valid_ids = {row[0] for row in ar.all()}

    # Skip already-members to avoid unique-constraint explosion
    existing_r = await db.execute(
        select(AgentTeamMember.agent_id).where(
            AgentTeamMember.team_id == team_id,
            AgentTeamMember.agent_id.in_(valid_ids),
        )
    )
    existing_ids = {row[0] for row in existing_r.all()}
    to_add = valid_ids - existing_ids

    for aid in to_add:
        db.add(AgentTeamMember(team_id=team_id, agent_id=aid))
    await db.commit()

    return {"added": len(to_add), "skipped": len(body.agent_ids) - len(to_add)}


@router.delete("/{team_id}/members/{agent_id}")
async def remove_team_member(
    team_id: UUID,
    agent_id: UUID,
    _admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(AgentTeamMember).where(
            AgentTeamMember.team_id == team_id,
            AgentTeamMember.agent_id == agent_id,
        )
    )
    member = r.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=404, detail="Nhân viên không thuộc nhóm")
    await db.delete(member)
    await db.commit()
    return {"message": "Đã xóa thành viên"}


# ---------------------------------------------------------------------------
# Channel (kênh) linkage — a team can be responsible for multiple channels
# ---------------------------------------------------------------------------


@router.post("/{team_id}/channels", status_code=201)
async def add_team_channels(
    team_id: UUID,
    body: TeamChannelsRequest,
    _admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    # Validate team is in scope
    team_stmt = select(AgentTeam).where(AgentTeam.id == team_id)
    if org_id is not None:
        team_stmt = team_stmt.where(AgentTeam.organization_id == org_id)
    r = await db.execute(team_stmt)
    if not r.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Không tìm thấy nhóm")

    if not body.channel_ids:
        return {"added": 0}

    # Only link channels that actually exist
    cr = await db.execute(select(WidgetConfig.id).where(WidgetConfig.id.in_(body.channel_ids)))
    valid_ids = {row[0] for row in cr.all()}

    # Skip already-linked channels
    existing_r = await db.execute(
        select(ChannelTeam.channel_id).where(
            ChannelTeam.team_id == team_id,
            ChannelTeam.channel_id.in_(valid_ids),
        )
    )
    existing_ids = {row[0] for row in existing_r.all()}
    to_add = valid_ids - existing_ids

    for cid in to_add:
        db.add(ChannelTeam(team_id=team_id, channel_id=cid))
    await db.commit()

    return {"added": len(to_add), "skipped": len(body.channel_ids) - len(to_add)}


@router.delete("/{team_id}/channels/{channel_id}")
async def remove_team_channel(
    team_id: UUID,
    channel_id: UUID,
    _admin: Agent = Depends(require_admin),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(ChannelTeam).where(
            ChannelTeam.team_id == team_id,
            ChannelTeam.channel_id == channel_id,
        )
    )
    link = r.scalar_one_or_none()
    if not link:
        raise HTTPException(status_code=404, detail="Kênh không thuộc nhóm")
    await db.delete(link)
    await db.commit()
    return {"message": "Đã gỡ kênh khỏi nhóm"}
