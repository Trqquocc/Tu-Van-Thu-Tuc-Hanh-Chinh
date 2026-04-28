"""UserReport — Role 3 submits up to Role 2 (bug, escalation, request, feedback)."""
import uuid

from sqlalchemy import Column, DateTime, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship

from app.models.base import Base


class UserReport(Base):
    __tablename__ = "user_reports"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    # Owning organization (tenant). Required after backfill migration.
    organization_id = Column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    author_id = Column(UUID(as_uuid=True), ForeignKey("agents.id", ondelete="CASCADE"), nullable=False, index=True)
    type = Column(String(32), nullable=False)            # 'bug' | 'escalation' | 'request' | 'feedback'
    subject = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    context = Column(JSONB, nullable=True)               # optional: {conversation_id, visitor_id}
    status = Column(String(16), nullable=False, default="open", index=True)   # open|in_progress|resolved|dismissed
    assignee_id = Column(UUID(as_uuid=True), ForeignKey("agents.id", ondelete="SET NULL"), nullable=True, index=True)
    resolution = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    author = relationship("Agent", foreign_keys=[author_id])
    assignee = relationship("Agent", foreign_keys=[assignee_id])
