"""SQLAlchemy model for Coze bot configurations managed via the admin UI."""

import uuid

from sqlalchemy import Boolean, Column, String
from sqlalchemy.dialects.postgresql import UUID

from app.models.base import Base, TimestampMixin


class CozeBot(Base, TimestampMixin):
    """Stores Coze bot credentials and activation state.

    Only one bot may have is_active=True at a time; the activate endpoint
    enforces this invariant atomically.
    """

    __tablename__ = "coze_bots"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False)
    avatar_url = Column(String(512), nullable=True)
    coze_bot_id = Column(String(255), nullable=False)
    # Personal access token — stored plain, masked in API responses
    personal_token = Column(String(512), nullable=False)
    is_active = Column(Boolean, default=False, nullable=False)
    # created_at inherited from TimestampMixin
