import uuid

from sqlalchemy import Boolean, Column, ForeignKey, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class Agent(Base, TimestampMixin):
    __tablename__ = "agents"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(100), nullable=False)
    # 'super_admin' | 'admin' | 'manager' | 'agent'
    # super_admin spans all orgs; others are scoped to organization_id.
    role = Column(String(20), default="agent")
    # NULL for super_admin (global); required for any other role at app layer.
    organization_id = Column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    is_active = Column(Boolean, default=True)
    avatar_url = Column(String(500), nullable=True)

    # 2FA (TOTP)
    totp_secret = Column(String(64), nullable=True)
    totp_enabled = Column(Boolean, default=False, nullable=False)
    # Hashed recovery codes (list of strings); one-time use — removed when consumed
    recovery_codes = Column(JSONB, nullable=True)

    conversations = relationship("Conversation", back_populates="assigned_agent")
    team_memberships = relationship(
        "AgentTeamMember",
        back_populates="agent",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
