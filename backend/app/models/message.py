import uuid

from sqlalchemy import Column, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID, JSONB

from app.models.base import Base, TimestampMixin


class Message(Base, TimestampMixin):
    __tablename__ = "messages"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    conversation_id = Column(UUID(as_uuid=True), ForeignKey("conversations.id"), nullable=False, index=True)
    sender_type = Column(String(10), nullable=False)  # 'visitor' | 'bot' | 'agent'
    sender_id = Column(UUID(as_uuid=True), nullable=True)
    content = Column(Text, nullable=False)
    metadata_ = Column("metadata", JSONB, default={})

    from sqlalchemy.orm import relationship
    conversation = relationship("Conversation", back_populates="messages")
