"""SMTP email helper backed by system_settings.

Reads `smtp_host/port/user/pass/from/admin_to` keys from system_settings.
Returns False (and logs warning) if SMTP not configured or send fails — never raises.
"""
import logging

import aiosmtplib
from email.message import EmailMessage
from sqlalchemy import select

from app.database import async_session
from app.models.system_setting import SystemSetting
from app.services.channels.crypto import decrypt

logger = logging.getLogger(__name__)

SMTP_KEYS = ("smtp_host", "smtp_port", "smtp_user", "smtp_pass_enc", "smtp_from", "smtp_admin_to")


async def _load_smtp_config() -> dict | None:
    async with async_session() as db:
        r = await db.execute(select(SystemSetting).where(SystemSetting.key.in_(SMTP_KEYS)))
        rows = {row.key: row.value for row in r.scalars().all()}
    if not rows.get("smtp_host"):
        return None
    return rows


async def send_email(to: str, subject: str, body: str) -> bool:
    cfg = await _load_smtp_config()
    if not cfg:
        logger.warning("SMTP not configured — skipping email '%s'", subject)
        return False
    msg = EmailMessage()
    msg["From"] = cfg.get("smtp_from") or cfg.get("smtp_user", "noreply@localhost")
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    try:
        password = decrypt(cfg.get("smtp_pass_enc")) if cfg.get("smtp_pass_enc") else None
        await aiosmtplib.send(
            msg,
            hostname=cfg["smtp_host"],
            port=int(cfg.get("smtp_port") or 587),
            username=cfg.get("smtp_user") or None,
            password=password,
            start_tls=True,
        )
        return True
    except Exception as e:
        logger.warning("SMTP send failed: %s", e)
        return False


async def send_admin_email(subject: str, body: str) -> bool:
    cfg = await _load_smtp_config()
    if not cfg or not cfg.get("smtp_admin_to"):
        return False
    return await send_email(cfg["smtp_admin_to"], subject, body)
