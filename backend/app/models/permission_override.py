"""PermissionOverride — per-role feature toggles managed by Role 1 / Role 2."""
import uuid

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID

from app.models.base import Base


class PermissionOverride(Base):
    __tablename__ = "permission_overrides"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    # NULL = default applies to all orgs; non-NULL = override scoped to that org.
    # Resolution order: org-specific row wins over NULL row for same (role, feature_key).
    organization_id = Column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    # Currently 'agent' for Role 3 toggles, 'manager_config' for Role 2 display prefs.
    role = Column(String(24), nullable=False, index=True)
    feature_key = Column(String(64), nullable=False)
    enabled = Column(Boolean, nullable=False, default=True)
    updated_by = Column(UUID(as_uuid=True), ForeignKey("agents.id", ondelete="SET NULL"), nullable=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    __table_args__ = (
        # Unique per (org, role, feature_key) — NULL org_id treated as distinct group by Postgres
        # so we add a partial unique index in the migration to enforce single global default row.
        UniqueConstraint(
            "organization_id", "role", "feature_key",
            name="uq_permission_overrides_org_role_key",
        ),
    )
