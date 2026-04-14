"""
Reports API endpoints — analytics and performance metrics.
Heavy SQL queries are delegated to reports_queries.py.
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.services.auth import get_current_agent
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
    db: AsyncSession = Depends(get_db),
):
    """Daily visitor counts grouped by type (guest/lead/customer)."""
    return await query_customer_traffic(db, days)


@router.get("/customer-distribution")
async def customer_distribution(
    current_agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Visitor distribution by country and conversation count by channel."""
    return await query_customer_distribution(db)


@router.get("/conversations")
async def conversations_report(
    days: int = Query(30, ge=1, le=365),
    current_agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Daily conversation counts: total, open, participated, closed."""
    return await query_conversations_daily(db, days)


@router.get("/conversations-heatmap")
async def conversations_heatmap(
    current_agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Heatmap of conversation activity by day-of-week and hour."""
    return await query_conversations_heatmap(db)


@router.get("/team-performance")
async def team_performance(
    days: int = Query(30, ge=1, le=365),
    current_agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Team-wide performance: reply counts, participation, response times."""
    return await query_team_performance(db, days)


@router.get("/individual-performance")
async def individual_performance(
    days: int = Query(30, ge=1, le=365),
    current_agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Current authenticated agent's personal performance metrics."""
    result = await query_team_performance(db, days, agent_id=str(current_agent.id))
    # Return single agent record flattened for convenience
    agent_data = result["agents"][0] if result["agents"] else None
    return {
        "median_first_response_seconds": result["median_first_response_seconds"],
        "median_response_seconds": result["median_response_seconds"],
        "median_close_seconds": result["median_close_seconds"],
        "agent": agent_data,
    }
