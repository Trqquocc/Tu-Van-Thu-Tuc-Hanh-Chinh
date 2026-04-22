"""Current-user profile + capability endpoints."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.services.auth import get_current_agent
from app.services.permission_service import build_capability_response

router = APIRouter()


@router.get("/capabilities")
async def my_capabilities(
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Return current user's role + computed capability map for UI gating."""
    return await build_capability_response(db, agent)
