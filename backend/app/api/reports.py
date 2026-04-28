"""
Reports API endpoints — analytics and performance metrics.
Heavy SQL queries are delegated to reports_queries.py.
"""
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.services.auth import get_current_agent
from app.services.org_context import get_current_org_id
from app.services.permission_service import load_overrides, require_capability
from app.services.permissions import Role, normalize_role
from app.api.reports_queries import (
    query_customer_traffic,
    query_customer_distribution,
    query_conversations_daily,
    query_conversations_heatmap,
    query_team_performance,
)

router = APIRouter()


@router.get("/customer-traffic")
async def customer_traffic(
    days: int = Query(30, ge=1, le=365),
    current_agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Daily visitor counts grouped by type (guest/lead/customer)."""
    return await query_customer_traffic(db, days, organization_id=org_id)


@router.get("/customer-distribution")
async def customer_distribution(
    current_agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Visitor distribution by country and conversation count by channel."""
    return await query_customer_distribution(db, organization_id=org_id)


@router.get("/conversations")
async def conversations_report(
    days: int = Query(30, ge=1, le=365),
    current_agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Daily conversation counts: total, open, participated, closed."""
    return await query_conversations_daily(db, days, organization_id=org_id)


@router.get("/conversations-heatmap")
async def conversations_heatmap(
    current_agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Heatmap of conversation activity by day-of-week and hour."""
    return await query_conversations_heatmap(db, organization_id=org_id)


@router.get("/team-performance")
async def team_performance(
    days: int = Query(30, ge=1, le=365),
    current_agent: Agent = Depends(require_capability("report.view_team_performance")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Team-wide performance.

    Role 3 sees rank + stats only (names stripped) if manager toggled
    ``report.team_performance_show_names`` off.
    """
    result = await query_team_performance(db, days, organization_id=org_id)

    role = normalize_role(current_agent.role)
    if role == Role.AGENT:
        manager_cfg = await load_overrides(db, role="manager_config", organization_id=org_id)
        show_names = manager_cfg.get("report.team_performance_show_names", True)
        if not show_names:
            # Strip names, expose rank + is_self
            agents = result.get("agents", [])
            anonymized = []
            for idx, a in enumerate(agents, start=1):
                anonymized.append({
                    "rank": idx,
                    "is_self": str(a.get("agent_id")) == str(current_agent.id),
                    "stats": {k: v for k, v in a.items() if k not in {"agent_name", "agent_id"}},
                })
            result = {**result, "agents": anonymized, "anonymous": True}
        else:
            result = {**result, "anonymous": False}
    return result


@router.get("/individual-performance")
async def individual_performance(
    days: int = Query(30, ge=1, le=365),
    current_agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Current authenticated agent's personal performance metrics."""
    result = await query_team_performance(db, days, agent_id=str(current_agent.id), organization_id=org_id)
    # Return single agent record flattened for convenience
    agent_data = result["agents"][0] if result["agents"] else None
    return {
        "median_first_response_seconds": result["median_first_response_seconds"],
        "median_response_seconds": result["median_response_seconds"],
        "median_close_seconds": result["median_close_seconds"],
        "agent": agent_data,
    }
