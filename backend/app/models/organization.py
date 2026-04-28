"""Organization (Đơn vị) — top-level tenant entity for ChatHub Hasontech.

Each Organization isolates: agents (except super_admin), channels, connections,
coze bots, knowledge base, agent teams, conversations (via channel), reports.

Statuses:
- 'active'  : normal operation
- 'locked'  : super_admin temporarily suspended; users in this org cannot login
soft-delete: deleted_at IS NOT NULL — row stays for restore.
"""
import uuid

from sqlalchemy import Column, DateTime, String, Text, func
from sqlalchemy.dialects.postgresql import UUID

from app.models.base import Base, TimestampMixin


class Organization(Base, TimestampMixin):
    __tablename__ = "organizations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(200), nullable=False)
    # URL-safe identifier; used in routes, exports, etc.
    slug = Column(String(80), nullable=False, unique=True, index=True)
    logo_url = Column(String(500), nullable=True)
    notes = Column(Text, nullable=True)
    # 'active' | 'locked'
    status = Column(String(20), nullable=False, default="active")
    # Soft-delete marker — service layer must filter `deleted_at IS NULL` for non-super_admin.
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
