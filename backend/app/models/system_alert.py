"""SystemAlert — in-app notifications (token expiry, integration errors, ...)."""
import uuid

from sqlalchemy import Column, DateTime, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import UUID

from app.models.base import Base


class SystemAlert(Base):
    __tablename__ = "system_alerts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    level = Column(String(20), default="warning", nullable=False)  # info | warning | error
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=True)
    channel_integration_id = Column(UUID(as_uuid=True), ForeignKey("channel_integrations.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    read_at = Column(DateTime(timezone=True), nullable=True)
