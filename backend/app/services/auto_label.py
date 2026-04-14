"""
Auto-label customer conversations based on message content.

Rule-based keyword classifier (Vietnamese + English). Returns a semantic label
like 'Sales', 'Support', 'Complaint', 'Feedback' — or None if confidence too low
(not enough information to classify).

KISS: no LLM dependency. Extend KEYWORDS dict to tune.
Staff can always remove an incorrect label via the existing visitor labels UI.
"""
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.visitor import Visitor

# Label -> keyword list. Order matters: first match wins when tied.
# Keep short and high-signal to minimize false positives.
KEYWORDS: dict[str, list[str]] = {
    "Complaint": [
        "khiếu nại", "phàn nàn", "tố cáo", "bức xúc", "thất vọng",
        "tệ", "dở", "kém", "chậm trễ", "không hài lòng", "tồi",
        "complaint", "terrible", "awful", "disappointed",
    ],
    "Support": [
        "lỗi", "không được", "không hoạt động", "hỏng", "sự cố",
        "hướng dẫn", "cách", "làm sao", "giúp", "trợ giúp", "hỗ trợ",
        "sửa", "khắc phục", "bị", "sao không",
        "error", "bug", "broken", "help", "how to", "fix", "issue", "problem",
    ],
    "Sales": [
        "giá", "báo giá", "mua", "đặt hàng", "thanh toán", "khuyến mãi",
        "ưu đãi", "giảm giá", "chiết khấu", "gói", "bảng giá", "phí",
        "đăng ký", "tư vấn mua", "quan tâm sản phẩm",
        "price", "pricing", "buy", "purchase", "order", "quote", "discount",
        "subscribe", "plan", "cost",
    ],
    "Feedback": [
        "cảm ơn", "tuyệt vời", "rất tốt", "hài lòng", "xuất sắc",
        "góp ý", "đánh giá", "nhận xét",
        "thanks", "thank you", "great", "awesome", "excellent", "feedback",
    ],
}

# Minimum content length to attempt classification — short messages like "ok",
# "hi" carry no signal.
MIN_CONTENT_LENGTH = 8


def classify_message(content: str) -> str | None:
    """
    Classify a single message. Returns label name or None if no match.

    Scoring: count keyword hits per label, pick the highest.
    Return None on tie-at-zero or content too short.
    """
    if not content or len(content.strip()) < MIN_CONTENT_LENGTH:
        return None

    text = content.lower()
    scores: dict[str, int] = {}
    for label, kws in KEYWORDS.items():
        hits = sum(1 for kw in kws if kw in text)
        if hits > 0:
            scores[label] = hits

    if not scores:
        return None

    # Pick label with max hits; ties broken by KEYWORDS insertion order
    # (Complaint > Support > Sales > Feedback — complaint is highest priority signal)
    max_score = max(scores.values())
    for label in KEYWORDS.keys():
        if scores.get(label) == max_score:
            return label
    return None


async def auto_label_visitor(
    db: AsyncSession, visitor_id: UUID, message_content: str
) -> str | None:
    """
    Classify the message and append label to visitor.labels if not already present.
    Returns the label added, or None if nothing added.
    """
    label = classify_message(message_content)
    if not label:
        return None

    result = await db.execute(select(Visitor).where(Visitor.id == visitor_id))
    visitor = result.scalar_one_or_none()
    if not visitor:
        return None

    current = list(visitor.labels or [])
    if label in current:
        return None

    current.append(label)
    visitor.labels = current
    # Force JSONB update detection
    from sqlalchemy.orm.attributes import flag_modified
    flag_modified(visitor, "labels")
    await db.commit()
    return label
