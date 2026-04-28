from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.agent import Agent
from app.models.conversation import Conversation
from app.schemas.message import MessageListResponse, MessageResponse
from app.services.auth import get_current_agent
from app.services.conversation import get_messages_paginated
from app.services.org_context import get_current_org_id

router = APIRouter()


@router.get("/{conversation_id}/messages", response_model=MessageListResponse)
async def get_messages(
    conversation_id: UUID,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    agent: Agent = Depends(get_current_agent),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    if org_id is not None:
        # Verify conversation belongs to caller's org via channel
        result = await db.execute(
            select(Conversation)
            .options(selectinload(Conversation.channel))
            .where(Conversation.id == conversation_id)
        )
        conv = result.scalar_one_or_none()
        if not conv or (conv.channel and conv.channel.organization_id != org_id):
            raise HTTPException(status_code=404, detail="Không tìm thấy hội thoại")

    messages, total = await get_messages_paginated(db, conversation_id, page, page_size)
    return MessageListResponse(
        messages=[MessageResponse.model_validate(m) for m in messages],
        total=total,
        page=page,
        page_size=page_size,
    )
