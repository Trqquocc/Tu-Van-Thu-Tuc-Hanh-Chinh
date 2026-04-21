"""ChannelTeam — M-N association between WidgetConfig (kênh) and AgentTeam (nhóm).

One channel can be handled by many teams; one team can handle many channels.

When a new inbound conversation arrives on a channel, the ingest pipeline looks
up this table: if the channel has exactly one team, the conversation is
auto-assigned to that team (so only its members receive the WS broadcast).
Otherwise the conversation stays unassigned and admins must route it manually.
"""
import uuid

from sqlalchemy import Column, DateTime, ForeignKey, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.models.base import Base


class ChannelTeam(Base):
    __tablename__ = "channel_teams"
    __table_args__ = (
        UniqueConstraint("channel_id", "team_id", name="uq_channel_team"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    channel_id = Column(
        UUID(as_uuid=True),
        ForeignKey("widget_configs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    team_id = Column(
        UUID(as_uuid=True),
        ForeignKey("agent_teams.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    channel = relationship("WidgetConfig", back_populates="team_links")
    team = relationship("AgentTeam", back_populates="channel_links")
