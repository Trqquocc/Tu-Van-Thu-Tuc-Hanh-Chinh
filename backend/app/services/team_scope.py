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
