"""Shared helpers for agent-team visibility scoping.

Kept in a dedicated service module to avoid circular imports between
``app.api.teams`` (CRUD endpoints), ``app.api.conversations`` (visibility
filters), and ``app.ws.*`` (team-scoped broadcast).
"""
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.agent import Agent
from app.models.agent_team import AgentTeamMember
from app.models.channel_team import ChannelTeam


async def agent_team_ids(db: AsyncSession, agent_id: UUID) -> list[UUID]:
    """Return the teams the given agent is currently a member of."""
    r = await db.execute(
        select(AgentTeamMember.team_id).where(AgentTeamMember.agent_id == agent_id)
    )
    return [row[0] for row in r.all()]


async def team_agent_ids(db: AsyncSession, team_id: UUID) -> list[UUID]:
    """Return the agents that belong to the given team."""
    r = await db.execute(
        select(AgentTeamMember.agent_id).where(AgentTeamMember.team_id == team_id)
    )
    return [row[0] for row in r.all()]


async def admin_agent_ids(db: AsyncSession) -> list[UUID]:
    """Return all active admin agent IDs — they always receive scoped broadcasts."""
    r = await db.execute(
        select(Agent.id).where(Agent.role == "admin", Agent.is_active.is_(True))
    )
    return [row[0] for row in r.all()]


async def channel_team_ids(db: AsyncSession, channel_id: UUID) -> list[UUID]:
    """Return the team IDs linked to the given channel (may be empty)."""
    r = await db.execute(
        select(ChannelTeam.team_id).where(ChannelTeam.channel_id == channel_id)
    )
    return [row[0] for row in r.all()]


async def resolve_auto_assigned_team(
    db: AsyncSession, channel_id: UUID | None
) -> UUID | None:
    """Pick the team to auto-assign for a new conversation on ``channel_id``.

    - No channel or no team linked → None (unassigned, visible to everyone).
    - Exactly one team linked → that team's id.
    - Multiple teams linked → None (ambiguous, admin must route manually).
    """
    if channel_id is None:
        return None
    team_ids = await channel_team_ids(db, channel_id)
    if len(team_ids) == 1:
        return team_ids[0]
    return None


async def conversation_broadcast_target_ids(
    db: AsyncSession, assigned_team_id: UUID | None
) -> list[UUID] | None:
    """Resolve which agent IDs should receive a WS event for a conversation.

    - Returns ``None`` if the conversation has no team (caller should fall back
      to the unrestricted ``broadcast_to_agents``).
    - Returns a de-duplicated list of team members + all admins otherwise.
    """
    if assigned_team_id is None:
        return None
    members = set(await team_agent_ids(db, assigned_team_id))
    members.update(await admin_agent_ids(db))
    return list(members)
