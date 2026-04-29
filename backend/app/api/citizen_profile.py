from __future__ import annotations

from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.conversation import Conversation
from app.models.message import Message
from app.models.visitor import Visitor
from app.services.auth import get_current_agent

router = APIRouter()

# Vietnamese government service keyword → category mapping
CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "Hộ tịch": ["khai sinh", "khai tử", "kết hôn", "ly hôn", "giám hộ", "nhận cha mẹ con", "thay đổi hộ tịch", "cải chính"],
    "Căn cước - Hộ khẩu": ["căn cước", "cccd", "cmnd", "hộ khẩu", "tạm trú", "thường trú", "nhập khẩu", "tách khẩu", "sổ hộ khẩu"],
    "Đất đai - Nhà ở": ["sổ đỏ", "sổ hồng", "giấy chứng nhận quyền sử dụng đất", "chuyển nhượng", "sang tên", "tách thửa", "xây dựng", "giấy phép xây dựng"],
    "Kinh doanh": ["đăng ký kinh doanh", "giấy phép kinh doanh", "doanh nghiệp", "hộ kinh doanh", "mã số thuế"],
    "Giáo dục": ["nhập học", "chuyển trường", "bằng tốt nghiệp", "văn bằng", "học bạ"],
    "Y tế - BHXH": ["bảo hiểm y tế", "bảo hiểm xã hội", "bhyt", "bhxh", "khám chữa bệnh", "giấy chuyển viện"],
    "Tư pháp": ["lý lịch tư pháp", "công chứng", "chứng thực", "xác nhận", "hợp pháp hóa"],
    "Giao thông": ["giấy phép lái xe", "bằng lái", "đăng ký xe", "sang tên xe", "phương tiện"],
    "Thủ tục hành chính": ["thủ tục", "hồ sơ", "giấy tờ", "đơn xin", "nộp hồ sơ", "kết quả", "tiếp nhận"],
}


def _extract_keywords_and_categories(messages: list[Message]) -> tuple[list[str], list[str]]:
    """
    Scan visitor message contents for known keywords.
    Returns (top_topics, categories_sorted_by_frequency).
    """
    keyword_counter: Counter = Counter()
    category_counter: Counter = Counter()

    for msg in messages:
        if msg.sender_type != "visitor" or not msg.content:
            continue
        text = msg.content.lower()
        for category, keywords in CATEGORY_KEYWORDS.items():
            for kw in keywords:
                count = text.count(kw)
                if count:
                    keyword_counter[kw] += count
                    category_counter[category] += count

    top_topics = [kw for kw, _ in keyword_counter.most_common(10)]
    categories = [cat for cat, _ in category_counter.most_common()]
    return top_topics, categories


@router.get("/{visitor_id}")
async def get_citizen_profile(
    visitor_id: str,
    current_agent=Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    # Validate visitor exists
    result = await db.execute(select(Visitor).where(Visitor.id == visitor_id))
    visitor = result.scalar_one_or_none()
    if not visitor:
        raise HTTPException(status_code=404, detail="Không tìm thấy công dân")

    # Fetch all conversations with messages eagerly loaded
    conv_result = await db.execute(
        select(Conversation)
        .where(Conversation.visitor_id == visitor.id)
        .options(selectinload(Conversation.messages))
        .order_by(Conversation.created_at.desc())
    )
    conversations = conv_result.scalars().all()

    # Collect all visitor messages across all conversations
    all_messages: list[Message] = []
    for conv in conversations:
        all_messages.extend(conv.messages)

    topics, categories = _extract_keywords_and_categories(all_messages)

    # Frequency stats — strip tzinfo then compare against UTC cutoffs
    now = datetime.now(timezone.utc)
    total_conversations = len(conversations)

    def _aware(dt: datetime) -> datetime:
        """Ensure datetime is UTC-aware regardless of DB driver behaviour."""
        return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)

    day_1 = sum(1 for c in conversations if c.created_at and _aware(c.created_at) >= now - timedelta(days=1))
    day_7 = sum(1 for c in conversations if c.created_at and _aware(c.created_at) >= now - timedelta(days=7))
    day_30 = sum(1 for c in conversations if c.created_at and _aware(c.created_at) >= now - timedelta(days=30))

    # Template-based summary
    if categories:
        category_text = ", ".join(categories[:3])
        topic_text = ", ".join(topics[:5]) if topics else "các thủ tục hành chính"
        summary = f"Công dân quan tâm đến {topic_text}. Lĩnh vực chính: {category_text}."
    else:
        summary = "Chưa đủ dữ liệu để phân tích chân dung công dân."

    return {
        "visitor_id": visitor_id,
        "topics": topics,
        "categories": categories,
        "frequency": {
            "total": total_conversations,
            "last_1_day": day_1,
            "last_7_days": day_7,
            "last_30_days": day_30,
        },
        "sessions_analyzed": total_conversations,
        "summary": summary,
    }
