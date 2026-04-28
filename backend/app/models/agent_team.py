"""Agent Team (Nhóm nhân viên) — groups agents for scoped conversation access.

- `AgentTeam` is the team itself (unique name, optional description).
- `AgentTeamMember` is the many-to-many association between agents and teams.
  One agent may belong to multiple teams; a team contains many agents.

Conversations reference a team via `conversations.assigned_team_id`. Non-admin
agents only see conversations whose team is either NULL or in their team list.
"""
import uuid

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class AgentTeam(Base, TimestampMixin):
    __tablename__ = "agent_teams"
    __table_args__ = (
        # Team name unique within an organization (not globally).
        UniqueConstraint("organization_id", "name", name="uq_agent_teams_org_name"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    # Owning organization (tenant). Required after backfill migration.
    organization_id = Column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # Note: not unique globally any more — see __table_args__ for org-scoped uniqueness.
    name = Column(String(100), nullable=False)
    description = Column(String(500), nullable=True)
    # True for the auto-created "Mặc định" department per org; cannot be deleted.
    is_default = Column(Boolean, nullable=False, default=False)
    updated_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    members = relationship(
        "AgentTeamMember",
        back_populates="team",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    channel_links = relationship(
        "ChannelTeam",
        back_populates="team",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class AgentTeamMember(Base):
    __tablename__ = "agent_team_members"
    __table_args__ = (
        UniqueConstraint("team_id", "agent_id", name="uq_team_agent"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    team_id = Column(
        UUID(as_uuid=True),
        ForeignKey("agent_teams.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    agent_id = Column(
        UUID(as_uuid=True),
        ForeignKey("agents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    joined_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    team = relationship("AgentTeam", back_populates="members")
    agent = relationship("Agent", back_populates="team_memberships")
