"""SMTP configuration endpoints (read/update/test).

Stores keys in `system_settings` table. The password is Fernet-encrypted via
`smtp_pass_enc` (we never echo it back).
"""
import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select

from app.database import get_db
from app.models.system_setting import SystemSetting
from app.services.auth import require_admin
from app.services.channels.crypto import encrypt
from app.services.email import send_email

logger = logging.getLogger(__name__)
router = APIRouter()

KEYS = ("smtp_host", "smtp_port", "smtp_user", "smtp_from", "smtp_admin_to")


class SmtpConfig(BaseModel):
    smtp_host: str | None = None
    smtp_port: int | None = 587
    smtp_user: str | None = None
    smtp_from: str | None = None
    smtp_admin_to: str | None = None
    smtp_password: str | None = None  # write-only; encrypted into smtp_pass_enc


@router.get("/smtp")
async def get_smtp(_=Depends(require_admin), db=Depends(get_db)):
    keys = (*KEYS, "smtp_pass_enc")
    rows = (await db.execute(select(SystemSetting).where(SystemSetting.key.in_(keys)))).scalars().all()
    data = {r.key: r.value for r in rows}
    return {
        "smtp_host": data.get("smtp_host"),
        "smtp_port": data.get("smtp_port"),
        "smtp_user": data.get("smtp_user"),
        "smtp_from": data.get("smtp_from"),
        "smtp_admin_to": data.get("smtp_admin_to"),
        "has_password": bool(data.get("smtp_pass_enc")),
    }


@router.put("/smtp")
async def put_smtp(body: SmtpConfig, _=Depends(require_admin), db=Depends(get_db)):
    payload = body.model_dump()
    pwd = payload.pop("smtp_password", None)
    for k in KEYS:
        v = payload.get(k)
        await _upsert(db, k, v)
    if pwd:
        await _upsert(db, "smtp_pass_enc", encrypt(pwd))
    await db.commit()
    return {"ok": True}


@router.post("/smtp/test")
async def test_smtp(_=Depends(require_admin), db=Depends(get_db)):
    r = await db.execute(select(SystemSetting).where(SystemSetting.key == "smtp_admin_to"))
    row = r.scalar_one_or_none()
    if not row or not row.value:
        raise HTTPException(400, "smtp_admin_to chưa cấu hình")
    ok = await send_email(row.value, "SMTP test", "Đây là email test từ hệ thống Tư vấn TTHC.")
    return {"sent": ok}


async def _upsert(db, key: str, value):
    r = await db.execute(select(SystemSetting).where(SystemSetting.key == key))
    row = r.scalar_one_or_none()
    if row:
        row.value = value
    else:
        db.add(SystemSetting(key=key, value=value))
