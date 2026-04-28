"""Seed script: ensure default organization, default admin, default widget config.

Order matters: org must exist before agent/widget reference it via FK.
On existing DBs the alembic migration `org_001` already created the default
TTHC org and backfilled rows; this script is a no-op there.
"""

import asyncio
import os

from sqlalchemy import select

from app.database import async_session
from app.models.agent import Agent
from app.models.organization import Organization
from app.models.widget_config import WidgetConfig
from app.services.auth import hash_password


DEFAULT_ORG_NAME = "TTHC Đà Nẵng"
DEFAULT_ORG_SLUG = "tthc-danang"


async def _ensure_default_org(db) -> Organization:
    """Create or fetch the default TTHC organization."""
    result = await db.execute(select(Organization).where(Organization.slug == DEFAULT_ORG_SLUG))
    org = result.scalar_one_or_none()
    if org is None:
        org = Organization(name=DEFAULT_ORG_NAME, slug=DEFAULT_ORG_SLUG, status="active")
        db.add(org)
        await db.flush()
        print(f"Đã tạo đơn vị mặc định: {DEFAULT_ORG_NAME}")
    return org


async def seed():
    async with async_session() as db:
        org = await _ensure_default_org(db)

        # Default admin (org-scoped). If env SUPER_ADMIN_EMAILS contains this
        # email it will be promoted to super_admin by the migration on next
        # alembic run; the seed itself only creates a regular admin.
        result = await db.execute(select(Agent).where(Agent.email == "admin@tthc.vn"))
        if not result.scalar_one_or_none():
            admin = Agent(
                email="admin@tthc.vn",
                password_hash=hash_password("admin123"),
                full_name="Quản trị viên",
                role="admin",
                organization_id=org.id,
            )
            db.add(admin)
            print("Đã tạo tài khoản admin: admin@tthc.vn / admin123")

        # Default widget config — scoped to default org.
        result = await db.execute(select(WidgetConfig).limit(1))
        if not result.scalar_one_or_none():
            config = WidgetConfig(
                organization_id=org.id,
                welcome_message=(
                    "Xin chào! Tôi là trợ lý hành chính thông minh của TP. Đà Nẵng.\n"
                    "Tôi có thể giúp bạn tra cứu thủ tục hành chính, hồ sơ cần chuẩn bị "
                    "và quy trình thực hiện.\nBạn cần hỗ trợ gì hôm nay?"
                ),
                suggested_questions=[
                    "Đăng ký khai sinh",
                    "Cấp phép xây dựng",
                    "Thủ tục mở doanh nghiệp",
                ],
            )
            db.add(config)
            print("Đã tạo cấu hình widget mặc định")

        # Promote super_admins from env (works on both fresh + existing DB).
        raw = os.environ.get("SUPER_ADMIN_EMAILS", "").strip()
        if raw:
            emails = [e.strip().lower() for e in raw.split(",") if e.strip()]
            if emails:
                from sqlalchemy import update

                await db.execute(
                    update(Agent)
                    .where(Agent.email.in_(emails))
                    .values(role="super_admin", organization_id=None)
                )
                print(f"Đã promote super_admin: {', '.join(emails)}")

        await db.commit()
    print("Seed hoàn tất!")


if __name__ == "__main__":
    asyncio.run(seed())
