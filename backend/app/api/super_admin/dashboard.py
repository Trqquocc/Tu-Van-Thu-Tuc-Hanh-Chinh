"""Super-admin: system-wide dashboard statistics."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.schemas.organization import DashboardStats, TopOrgEntry
from app.services.auth import require_super_admin
from app.services.organization_service import get_dashboard_stats

router = APIRouter()


@router.get("/", response_model=DashboardStats)
async def dashboard(
    actor: Agent = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    stats = await get_dashboard_stats(db)
    stats["top_orgs"] = [TopOrgEntry(**entry) for entry in stats["top_orgs"]]
    return DashboardStats(**stats)
