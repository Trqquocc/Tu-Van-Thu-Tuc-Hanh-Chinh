"""Business logic for super-admin organization management.

All mutating functions expect the caller to commit the session after calling.
Audit rows are flushed inside each function (same transaction).
"""
import secrets
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Tuple
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.agent import Agent
from app.models.agent_team import AgentTeam
from app.models.conversation import Conversation
from app.models.organization import Organization
from app.models.widget_config import WidgetConfig
from app.schemas.organization import OrganizationCreate, OrganizationPatch, OrgAdminCreate
from app.services.audit import audit
from app.services.auth import hash_password


def _gen_temp_password() -> str:
    """12-char URL-safe random password (secrets module, no plaintext stored)."""
    return secrets.token_urlsafe(9)  # produces exactly 12 base64url chars


# ---------------------------------------------------------------------------
# Read helpers
# ---------------------------------------------------------------------------

async def list_orgs(db: AsyncSession, include_deleted: bool = False) -> List[Organization]:
    stmt = select(Organization)
    if not include_deleted:
        stmt = stmt.where(Organization.deleted_at.is_(None))
    stmt = stmt.order_by(Organization.created_at.desc())
    result = await db.execute(stmt)
    return list(result.scalars().all())


async def get_org(db: AsyncSession, org_id: UUID) -> Optional[Organization]:
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    return result.scalar_one_or_none()


async def _get_org_or_404(db: AsyncSession, org_id: UUID) -> Organization:
    org = await get_org(db, org_id)
    if org is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy đơn vị")
    return org


# ---------------------------------------------------------------------------
# Org counts (for detail view)
# ---------------------------------------------------------------------------

async def _count_org_agents(db: AsyncSession, org_id: UUID) -> int:
    result = await db.execute(
        select(func.count()).where(Agent.organization_id == org_id)
    )
    return result.scalar_one()


async def _count_org_channels(db: AsyncSession, org_id: UUID) -> int:
    result = await db.execute(
        select(func.count()).where(WidgetConfig.organization_id == org_id)
    )
    return result.scalar_one()


async def _count_org_conversations(db: AsyncSession, org_id: UUID) -> int:
    """Count conversations via widget_configs FK chain: conversations.channel_id → widget_configs.organization_id."""
    result = await db.execute(
        select(func.count(Conversation.id))
        .join(WidgetConfig, Conversation.channel_id == WidgetConfig.id)
        .where(WidgetConfig.organization_id == org_id)
    )
    return result.scalar_one()


async def get_org_with_counts(db: AsyncSession, org_id: UUID) -> Tuple[Organization, dict]:
    """Return (org, counts_dict). Raises 404 if org missing."""
    org = await _get_org_or_404(db, org_id)
    counts = {
        "agents_count": await _count_org_agents(db, org_id),
        "channels_count": await _count_org_channels(db, org_id),
        "conversations_count": await _count_org_conversations(db, org_id),
    }
    return org, counts


# ---------------------------------------------------------------------------
# Create
# ---------------------------------------------------------------------------

async def create_org_with_admin(
    db: AsyncSession,
    payload: OrganizationCreate,
    actor: Agent,
) -> Tuple[Organization, Agent, str]:
    """Atomically create org + default team + initial admin agent.

    Returns (org, admin_agent, plain_temp_password).
    Raises HTTP 400 if slug already taken.
    """
    # Slug uniqueness check
    existing = await db.execute(
        select(Organization).where(Organization.slug == payload.slug)
    )
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Slug '{payload.slug}' đã được sử dụng, vui lòng chọn slug khác",
        )

    # Check email uniqueness for admin
    email_exists = await db.execute(
        select(Agent).where(Agent.email == payload.admin_email)
    )
    if email_exists.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Email '{payload.admin_email}' đã tồn tại trong hệ thống",
        )

    # Create org
    org = Organization(
        name=payload.name,
        slug=payload.slug,
        logo_url=payload.logo_url,
        notes=payload.notes,
        status="active",
    )
    db.add(org)
    await db.flush()  # get org.id before dependent rows

    # Create default team
    default_team = AgentTeam(
        organization_id=org.id,
        name="Mặc định",
        description="Nhóm mặc định của đơn vị",
        is_default=True,
    )
    db.add(default_team)

    # Create org admin agent
    temp_password = _gen_temp_password()
    admin_agent = Agent(
        email=payload.admin_email,
        full_name=payload.admin_full_name,
        password_hash=hash_password(temp_password),
        role="admin",
        organization_id=org.id,
        is_active=True,
    )
    db.add(admin_agent)
    await db.flush()

    # Audit
    await audit(
        db, actor, "org.create",
        target_type="organization",
        target_id=str(org.id),
        meta={"name": org.name, "slug": org.slug, "admin_email": payload.admin_email},
    )

    return org, admin_agent, temp_password


# ---------------------------------------------------------------------------
# Update / status transitions
# ---------------------------------------------------------------------------

async def patch_org(
    db: AsyncSession,
    org_id: UUID,
    payload: OrganizationPatch,
    actor: Agent,
) -> Organization:
    org = await _get_org_or_404(db, org_id)
    changes: dict = {}
    if payload.name is not None:
        org.name = payload.name
        changes["name"] = payload.name
    if payload.logo_url is not None:
        org.logo_url = payload.logo_url
        changes["logo_url"] = payload.logo_url
    if payload.notes is not None:
        org.notes = payload.notes
        changes["notes"] = payload.notes
    if changes:
        await audit(
            db, actor, "org.patch",
            target_type="organization",
            target_id=str(org.id),
            meta=changes,
        )
    await db.flush()
    return org


async def lock_org(db: AsyncSession, org_id: UUID, actor: Agent) -> Organization:
    org = await _get_org_or_404(db, org_id)
    org.status = "locked"
    await db.flush()
    await audit(
        db, actor, "org.lock",
        target_type="organization",
        target_id=str(org.id),
    )
    return org


async def unlock_org(db: AsyncSession, org_id: UUID, actor: Agent) -> Organization:
    org = await _get_org_or_404(db, org_id)
    org.status = "active"
    await db.flush()
    await audit(
        db, actor, "org.unlock",
        target_type="organization",
        target_id=str(org.id),
    )
    return org


async def soft_delete_org(db: AsyncSession, org_id: UUID, actor: Agent) -> Organization:
    org = await _get_org_or_404(db, org_id)
    org.deleted_at = datetime.now(timezone.utc)
    await db.flush()
    await audit(
        db, actor, "org.delete",
        target_type="organization",
        target_id=str(org.id),
    )
    return org


async def restore_org(db: AsyncSession, org_id: UUID, actor: Agent) -> Organization:
    # Must fetch including deleted rows
    result = await db.execute(select(Organization).where(Organization.id == org_id))
    org = result.scalar_one_or_none()
    if org is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy đơn vị")
    org.deleted_at = None
    await db.flush()
    await audit(
        db, actor, "org.restore",
        target_type="organization",
        target_id=str(org.id),
    )
    return org


# ---------------------------------------------------------------------------
# Org admin management
# ---------------------------------------------------------------------------

async def list_org_admins(db: AsyncSession, org_id: UUID) -> List[Agent]:
    result = await db.execute(
        select(Agent).where(
            Agent.organization_id == org_id,
            Agent.role == "admin",
        )
    )
    return list(result.scalars().all())


async def create_org_admin(
    db: AsyncSession,
    org_id: UUID,
    payload: OrgAdminCreate,
    actor: Agent,
) -> Tuple[Agent, str]:
    """Create an additional admin for an org. Returns (agent, plain_password)."""
    # Verify org exists
    await _get_org_or_404(db, org_id)

    # Email uniqueness
    existing = await db.execute(select(Agent).where(Agent.email == payload.email))
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Email '{payload.email}' đã tồn tại trong hệ thống",
        )

    temp_password = _gen_temp_password()
    agent = Agent(
        email=payload.email,
        full_name=payload.full_name,
        password_hash=hash_password(temp_password),
        role="admin",
        organization_id=org_id,
        is_active=True,
    )
    db.add(agent)
    await db.flush()

    await audit(
        db, actor, "org.admin.create",
        target_type="agent",
        target_id=str(agent.id),
        meta={"org_id": str(org_id), "email": payload.email},
    )
    return agent, temp_password


async def reset_admin_password(db: AsyncSession, agent_id: UUID, actor: Agent) -> str:
    """Generate new random password for any agent. Returns plain text (shown once)."""
    result = await db.execute(select(Agent).where(Agent.id == agent_id))
    agent = result.scalar_one_or_none()
    if agent is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy tài khoản")

    new_password = _gen_temp_password()
    agent.password_hash = hash_password(new_password)
    await db.flush()

    await audit(
        db, actor, "org.admin.reset_password",
        target_type="agent",
        target_id=str(agent_id),
        meta={"org_id": str(agent.organization_id)},
    )
    return new_password


# ---------------------------------------------------------------------------
# Dashboard stats
# ---------------------------------------------------------------------------

async def get_dashboard_stats(db: AsyncSession) -> dict:
    """Aggregate system-wide stats for super_admin dashboard."""
    # Org counts
    orgs_total = (await db.execute(
        select(func.count()).select_from(Organization).where(Organization.deleted_at.is_(None))
    )).scalar_one()

    active_orgs = (await db.execute(
        select(func.count()).select_from(Organization).where(
            Organization.deleted_at.is_(None),
            Organization.status == "active",
        )
    )).scalar_one()

    locked_orgs = (await db.execute(
        select(func.count()).select_from(Organization).where(
            Organization.deleted_at.is_(None),
            Organization.status == "locked",
        )
    )).scalar_one()

    # Agent count (exclude super_admin)
    agents_total = (await db.execute(
        select(func.count()).select_from(Agent).where(Agent.role != "super_admin")
    )).scalar_one()

    # Conversation counts
    conversations_total = (await db.execute(
        select(func.count()).select_from(Conversation)
    )).scalar_one()

    cutoff_30d = datetime.now(timezone.utc) - timedelta(days=30)
    conversations_30d = (await db.execute(
        select(func.count()).select_from(Conversation).where(
            Conversation.created_at >= cutoff_30d
        )
    )).scalar_one()

    # Top orgs by conversation volume (join through widget_configs)
    top_rows = (await db.execute(
        select(
            Organization.id.label("org_id"),
            Organization.name,
            func.count(Conversation.id).label("conversations_count"),
        )
        .join(WidgetConfig, WidgetConfig.organization_id == Organization.id)
        .join(Conversation, Conversation.channel_id == WidgetConfig.id)
        .where(Organization.deleted_at.is_(None))
        .group_by(Organization.id, Organization.name)
        .order_by(func.count(Conversation.id).desc())
        .limit(10)
    )).all()

    top_orgs = [
        {"org_id": row.org_id, "name": row.name, "conversations_count": row.conversations_count}
        for row in top_rows
    ]

    return {
        "orgs_count": orgs_total,
        "active_orgs": active_orgs,
        "locked_orgs": locked_orgs,
        "agents_total": agents_total,
        "conversations_total": conversations_total,
        "conversations_30d": conversations_30d,
        "top_orgs": top_orgs,
    }
