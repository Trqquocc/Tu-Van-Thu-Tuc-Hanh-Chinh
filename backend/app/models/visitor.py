import uuid

from sqlalchemy import Column, DateTime, String, Text
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class Visitor(Base, TimestampMixin):
    __tablename__ = "visitors"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id = Column(String(255), unique=True, nullable=False, index=True)
    name = Column(String(100))
    type = Column(String(20), default="guest")  # 'guest' | 'lead' | 'customer'
    metadata_ = Column("metadata", JSONB, default={})

    # Channel origin (web | facebook | zalo)
    platform = Column(String(20), default="web", nullable=False, index=True)
    external_user_id = Column(String(255), nullable=True, index=True)  # FB PSID / Zalo user_id
    last_profile_sync_at = Column(DateTime(timezone=True), nullable=True)

    # Extended profile fields
    phone = Column(String(20), nullable=True)
    email = Column(String(255), nullable=True)
    country = Column(String(100), nullable=True)
    city = Column(String(100), nullable=True)
    address = Column(String(500), nullable=True)
    timezone = Column(String(50), nullable=True)
    gender = Column(String(20), nullable=True)
    birthday = Column(String(20), nullable=True)
    labels = Column(JSONB, default=[])
    notes = Column(Text, nullable=True)
    avatar_url = Column(String(500), nullable=True)

    conversations = relationship("Conversation", back_populates="visitor")
