"""Public visitor upsert endpoint — no auth required.

Used by the chat widget to register customer info (lead form) before chat starts.
"""

import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.visitor import Visitor

router = APIRouter()


class PublicVisitorUpsertRequest(BaseModel):
    session_id: str
    name: str | None = None
    phone: str | None = None
    email: str | None = None
    channel_id: str | None = None


class PublicVisitorUpsertResponse(BaseModel):
    id: str
    session_id: str

    model_config = {"from_attributes": True}


@router.post("/public", response_model=PublicVisitorUpsertResponse, status_code=200)
async def upsert_visitor_public(
    body: PublicVisitorUpsertRequest,
    db: AsyncSession = Depends(get_db),
):
    """Create or update a visitor by session_id with lead info.

    Sets visitor type to 'lead' when name or phone is provided.
    No authentication required — called directly from the chat widget.
    """
    result = await db.execute(
        select(Visitor).where(Visitor.session_id == body.session_id)
    )
    visitor = result.scalar_one_or_none()

    has_contact = bool(body.name or body.phone or body.email)

    # If an existing visitor is already a lead, treat this submission as a NEW
    # customer: rotate session_id and create a fresh visitor row instead of
    # overwriting the previous lead's info. The widget will persist the new
    # session_id returned in the response and reconnect.
    if visitor is not None and visitor.type == "lead" and has_contact:
        new_session_id = str(uuid.uuid4())
        visitor = Visitor(session_id=new_session_id)
        db.add(visitor)
    elif visitor is None:
        visitor = Visitor(session_id=body.session_id)
        db.add(visitor)

    if body.name is not None:
        visitor.name = body.name
    if body.phone is not None:
        visitor.phone = body.phone
    if body.email is not None:
        visitor.email = body.email

    # Promote to 'lead' whenever contact info is provided
    if has_contact:
        visitor.type = "lead"

    await db.commit()
    await db.refresh(visitor)

    return PublicVisitorUpsertResponse(id=str(visitor.id), session_id=visitor.session_id)
