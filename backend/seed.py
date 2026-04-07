"""Seed script: creates default admin agent and widget config."""

import asyncio

from sqlalchemy import select

from app.database import async_session
from app.models.agent import Agent
from app.models.widget_config import WidgetConfig
from app.services.auth import hash_password


async def seed():
    async with async_session() as db:
        # Create default admin
        result = await db.execute(select(Agent).where(Agent.email == "admin@tthc.vn"))
        if not result.scalar_one_or_none():
            admin = Agent(
                email="admin@tthc.vn",
                password_hash=hash_password("admin123"),
                full_name="Quản trị viên",
                role="admin",
            )
            db.add(admin)
            print("Đã tạo tài khoản admin: admin@tthc.vn / admin123")

        # Create agent1
        result = await db.execute(select(Agent).where(Agent.email == "agent1@danang.gov.vn"))
        if not result.scalar_one_or_none():
            agent1 = Agent(
                email="agent1@danang.gov.vn",
                password_hash=hash_password("agent123"),
                full_name="Trần Thị Bình",
                role="agent",
            )
            db.add(agent1)
            print("Đã tạo tài khoản agent: agent1@danang.gov.vn / agent123")

        # Create agent2
        result = await db.execute(select(Agent).where(Agent.email == "agent2@danang.gov.vn"))
        if not result.scalar_one_or_none():
            agent2 = Agent(
                email="agent2@danang.gov.vn",
                password_hash=hash_password("agent123"),
                full_name="Lê Hoàng Cường",
                role="agent",
            )
            db.add(agent2)
            print("Đã tạo tài khoản agent: agent2@danang.gov.vn / agent123")

        # Create default widget config
        result = await db.execute(select(WidgetConfig).limit(1))
        if not result.scalar_one_or_none():
            config = WidgetConfig(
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

        await db.commit()
    print("Seed hoàn tất!")


if __name__ == "__main__":
    asyncio.run(seed())
