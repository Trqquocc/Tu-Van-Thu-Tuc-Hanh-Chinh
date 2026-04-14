"""Demo seed — create MOCK Facebook + Zalo integrations and inbound messages.

DEV/STAGING ONLY. Refuses to run when APP_ENV=production. Produces fake integrations
with garbage tokens; any real API call against them will fail by design.

    docker compose exec -T backend python seed_channel_demo.py
"""
import asyncio
import os
import sys

if os.getenv("APP_ENV", "development").lower() == "production":
    sys.exit("Refusing to run seed_channel_demo.py in production.")
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from sqlalchemy import select

from app.database import async_session
from app.models.channel_integration import ChannelIntegration
from app.models.conversation import Conversation
from app.models.message import Message
from app.models.visitor import Visitor
from app.models.widget_config import WidgetConfig
from app.services.channels.crypto import encrypt


DEMO_USERS = {
    "facebook": [
        ("fb_psid_1001", "Nguyễn Văn Demo FB", "Xin chào, tôi cần tư vấn cấp lại CCCD."),
        ("fb_psid_1002", "Trần Thị FB", "Đăng ký khai sinh ở đâu ạ?"),
    ],
    "zalo": [
        ("zalo_uid_2001", "Lê Minh Zalo", "Cho mình hỏi thủ tục đăng ký kết hôn."),
        ("zalo_uid_2002", "Phạm Thu Zalo", "Bao giờ có kết quả hồ sơ của tôi?"),
    ],
}


async def upsert_integration(db, channel_id, platform: str) -> ChannelIntegration:
    r = await db.execute(
        select(ChannelIntegration).where(
            ChannelIntegration.channel_id == channel_id,
            ChannelIntegration.platform == platform,
        )
    )
    i = r.scalar_one_or_none()
    if i:
        return i
    i = ChannelIntegration(
        channel_id=channel_id,
        platform=platform,
        external_id=f"demo_{platform}_page",
        display_name=f"Demo {platform.upper()} OA/Page",
        app_id_enc=encrypt("demo_app_id"),
        app_secret_enc=encrypt("demo_app_secret"),
        access_token_enc=encrypt("demo_access_token"),
        refresh_token_enc=encrypt("demo_refresh") if platform == "zalo" else None,
        token_expires_at=datetime.now(timezone.utc) + timedelta(days=30),
        last_refreshed_at=datetime.now(timezone.utc),
        status="active",
        verify_token="demo_verify_token",
    )
    db.add(i)
    await db.commit()
    await db.refresh(i)
    return i


async def upsert_visitor(db, platform: str, external_id: str, name: str) -> Visitor:
    r = await db.execute(
        select(Visitor).where(Visitor.platform == platform, Visitor.external_user_id == external_id)
    )
    v = r.scalar_one_or_none()
    if v:
        return v
    v = Visitor(
        session_id=f"{platform}:{external_id}",
        platform=platform,
        external_user_id=external_id,
        name=name,
        avatar_url=f"https://api.dicebear.com/7.x/avataaars/svg?seed={external_id}",
        last_profile_sync_at=datetime.now(timezone.utc),
    )
    db.add(v)
    await db.commit()
    await db.refresh(v)
    return v


async def upsert_conversation(db, visitor: Visitor, channel_id, platform: str) -> Conversation:
    r = await db.execute(
        select(Conversation)
        .where(Conversation.visitor_id == visitor.id)
        .where(Conversation.status.notin_(["closed", "spam"]))
    )
    c = r.scalar_one_or_none()
    if c:
        return c
    c = Conversation(
        visitor_id=visitor.id,
        status="bot",
        source=platform,
        channel_id=channel_id,
        external_thread_id=visitor.external_user_id,
    )
    db.add(c)
    await db.commit()
    await db.refresh(c)
    return c


async def main() -> None:
    async with async_session() as db:
        # Pick first channel
        r = await db.execute(select(WidgetConfig).limit(1))
        channel = r.scalar_one_or_none()
        if not channel:
            print("No WidgetConfig found. Run seed.py first.")
            return
        print(f"Using channel {channel.id} ({channel.channel_name})")

        for platform, users in DEMO_USERS.items():
            integration = await upsert_integration(db, channel.id, platform)
            print(f"  {platform}: integration {integration.id}")
            for ext_id, name, text in users:
                visitor = await upsert_visitor(db, platform, ext_id, name)
                conv = await upsert_conversation(db, visitor, channel.id, platform)
                msg = Message(
                    conversation_id=conv.id,
                    sender_type="visitor",
                    content=text,
                )
                db.add(msg)
                # Fake bot reply
                db.add(
                    Message(
                        conversation_id=conv.id,
                        sender_type="bot",
                        content=f"Cảm ơn bạn đã liên hệ qua {platform.upper()}. Tôi đang kiểm tra thông tin.",
                    )
                )
                print(f"    visitor {visitor.name} + message")
        await db.commit()
        print("Demo seed done.")


if __name__ == "__main__":
    asyncio.run(main())
