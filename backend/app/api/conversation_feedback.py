from __future__ import annotations

from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.conversation import Conversation
from app.models.conversation_feedback import ConversationFeedback
from app.models.visitor import Visitor
from app.models.widget_config import WidgetConfig
from app.services.auth import get_current_agent

router = APIRouter()


class FeedbackSubmit(BaseModel):
    session_id: str
    rating: int
    comment: str | None = None


@router.post("/public")
async def submit_feedback(
    body: FeedbackSubmit,
    db: AsyncSession = Depends(get_db),
):
    if body.rating < 1 or body.rating > 5:
        raise HTTPException(status_code=400, detail="Đánh giá phải từ 1 đến 5")

    result = await db.execute(select(Visitor).where(Visitor.session_id == body.session_id))
    visitor = result.scalar_one_or_none()
    if not visitor:
        raise HTTPException(status_code=404, detail="Không tìm thấy khách")

    result = await db.execute(
        select(Conversation)
        .where(Conversation.visitor_id == visitor.id)
        .order_by(Conversation.created_at.desc())
        .limit(1)
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="Không tìm thấy phiên hội thoại")

    existing = await db.execute(
        select(ConversationFeedback)
        .where(ConversationFeedback.conversation_id == conv.id)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Đã đánh giá phiên này")

    feedback = ConversationFeedback(
        conversation_id=conv.id,
        visitor_id=visitor.id,
        rating=body.rating,
        comment=body.comment,
    )
    db.add(feedback)
    await db.commit()
    return {"ok": True}


@router.get("/stats")
async def feedback_stats(
    days: int = Query(default=30, ge=1, le=365),
    current_agent=Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    since = datetime.now(timezone.utc) - timedelta(days=days)

    total_result = await db.execute(
        select(func.count(ConversationFeedback.id))
        .where(ConversationFeedback.created_at >= since)
    )
    total_count = total_result.scalar_one()

    avg_result = await db.execute(
        select(func.avg(ConversationFeedback.rating))
        .where(ConversationFeedback.created_at >= since)
    )
    average_rating = avg_result.scalar_one()

    dist_result = await db.execute(
        select(ConversationFeedback.rating, func.count(ConversationFeedback.id))
        .where(ConversationFeedback.created_at >= since)
        .group_by(ConversationFeedback.rating)
    )
    distribution = {i: 0 for i in range(1, 6)}
    for row in dist_result.all():
        distribution[row[0]] = row[1]

    return {
        "total_count": total_count,
        "average_rating": round(float(average_rating), 2) if average_rating else None,
        "distribution": distribution,
    }


@router.get("/list")
async def feedback_list(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    rating: int | None = Query(default=None, ge=1, le=5),
    current_agent=Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(ConversationFeedback, Visitor, Conversation, WidgetConfig)
        .join(Visitor, ConversationFeedback.visitor_id == Visitor.id)
        .join(Conversation, ConversationFeedback.conversation_id == Conversation.id)
        .outerjoin(WidgetConfig, Conversation.channel_id == WidgetConfig.id)
        .order_by(ConversationFeedback.created_at.desc())
    )
    if rating is not None:
        stmt = stmt.where(ConversationFeedback.rating == rating)

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total_result = await db.execute(count_stmt)
    total = total_result.scalar_one()

    stmt = stmt.offset((page - 1) * page_size).limit(page_size)
    rows = await db.execute(stmt)

    items = []
    for fb, visitor, conv, wc in rows.all():
        items.append({
            "id": str(fb.id),
            "conversation_id": str(fb.conversation_id),
            "visitor_name": visitor.name or visitor.session_id,
            "rating": fb.rating,
            "comment": fb.comment,
            "created_at": fb.created_at,
            "channel_name": wc.channel_name if wc else None,
        })

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": items,
    }
