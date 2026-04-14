"""Bulk operations on visitors: update type, delete."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.models.conversation import Conversation
from app.models.message import Message
from app.models.visitor import Visitor
from app.services.auth import get_current_agent

router = APIRouter()

VALID_TYPES = {"guest", "lead", "customer"}


class BulkUpdateTypeRequest(BaseModel):
    ids: list[str]
    type: str


class BulkDeleteRequest(BaseModel):
    ids: list[str]


@router.post("/bulk/update-type")
async def bulk_update_type(
    body: BulkUpdateTypeRequest,
    _agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Update visitor type for multiple visitors at once."""
    if body.type not in VALID_TYPES:
        raise HTTPException(status_code=400, detail="Loại không hợp lệ (guest, lead, customer)")
    if not body.ids:
        return {"updated": 0}

    uuids = [UUID(id_str) for id_str in body.ids]
    result = await db.execute(select(Visitor).where(Visitor.id.in_(uuids)))
    visitors = result.scalars().all()

    for v in visitors:
        v.type = body.type

    await db.commit()
    return {"updated": len(visitors)}


@router.post("/bulk/delete")
async def bulk_delete(
    body: BulkDeleteRequest,
    _agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple visitors and their conversations/messages."""
    if not body.ids:
        return {"deleted": 0}

    uuids = [UUID(id_str) for id_str in body.ids]

    # Find conversation IDs belonging to these visitors
    conv_result = await db.execute(
        select(Conversation.id).where(Conversation.visitor_id.in_(uuids))
    )
    conv_ids = [row[0] for row in conv_result.all()]

    # Delete messages → conversations → visitors (respect FK order)
    if conv_ids:
        await db.execute(delete(Message).where(Message.conversation_id.in_(conv_ids)))
        await db.execute(delete(Conversation).where(Conversation.id.in_(conv_ids)))

    result = await db.execute(delete(Visitor).where(Visitor.id.in_(uuids)))
    await db.commit()
    return {"deleted": result.rowcount}
