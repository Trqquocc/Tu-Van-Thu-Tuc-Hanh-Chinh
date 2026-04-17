import uuid

from sqlalchemy import Column, DateTime, ForeignKey, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class Conversation(Base, TimestampMixin):
    __tablename__ = "conversations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    visitor_id = Column(UUID(as_uuid=True), ForeignKey("visitors.id"), nullable=False)
    assigned_agent_id = Column(UUID(as_uuid=True), ForeignKey("agents.id"), nullable=True)
    assigned_team_id = Column(
        UUID(as_uuid=True),
        ForeignKey("agent_teams.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    channel_id = Column(UUID(as_uuid=True), ForeignKey("widget_configs.id"), nullable=True)
    status = Column(String(20), default="bot", index=True)  # 'bot' | 'agent' | 'closed' | 'spam'
    source = Column(String(20), default="web", nullable=False, index=True)  # 'web' | 'facebook' | 'zalo'
    external_thread_id = Column(String(255), nullable=True)  # PSID/user_id for outbound reply
    coze_conversation_id = Column(String(255), nullable=True)
    topic = Column(String(200), nullable=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    closed_at = Column(DateTime(timezone=True), nullable=True)

    visitor = relationship("Visitor", back_populates="conversations")
    assigned_agent = relationship("Agent", back_populates="conversations")
    assigned_team = relationship("AgentTeam", foreign_keys=[assigned_team_id])
    channel = relationship("WidgetConfig", foreign_keys=[channel_id])
    messages = relationship("Message", back_populates="conversation", order_by="Message.created_at")
