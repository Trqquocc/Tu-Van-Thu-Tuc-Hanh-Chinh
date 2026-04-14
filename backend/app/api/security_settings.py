"""Admin endpoints for system-wide security settings (e.g. enforce 2FA)."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.schemas.auth import SecuritySettings
from app.services.auth import require_admin
from app.services.system_settings import get_security_settings, update_security_settings

router = APIRouter()


@router.get("/security", response_model=SecuritySettings)
async def read_security(
    _: Agent = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    return SecuritySettings(**await get_security_settings(db))


@router.patch("/security", response_model=SecuritySettings)
async def patch_security(
    body: SecuritySettings,
    _: Agent = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    updated = await update_security_settings(db, body.model_dump())
    return SecuritySettings(**updated)
