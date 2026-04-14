"""Helpers to read/write rows in the system_settings table."""
from typing import Any, Dict

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.system_setting import SystemSetting

SECURITY_KEY = "security"
SECURITY_DEFAULT: Dict[str, Any] = {"require_2fa_all": False}


async def get_security_settings(db: AsyncSession) -> Dict[str, Any]:
    row = (await db.execute(select(SystemSetting).where(SystemSetting.key == SECURITY_KEY))).scalar_one_or_none()
    if not row:
        return dict(SECURITY_DEFAULT)
    # Merge with defaults so new keys surface safely
    return {**SECURITY_DEFAULT, **(row.value or {})}


async def update_security_settings(db: AsyncSession, patch: Dict[str, Any]) -> Dict[str, Any]:
    row = (await db.execute(select(SystemSetting).where(SystemSetting.key == SECURITY_KEY))).scalar_one_or_none()
    merged = {**SECURITY_DEFAULT, **(row.value if row else {}), **patch}
    if row:
        row.value = merged
    else:
        db.add(SystemSetting(key=SECURITY_KEY, value=merged))
    await db.commit()
    return merged
