from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class ConversationResponse(BaseModel):
    id: UUID
    visitor_id: UUID
    assigned_agent_id: UUID | None
    status: str
    source: str = "web"  # 'web' | 'facebook' | 'zalo'
    created_at: datetime
    updated_at: datetime
    closed_at: datetime | None
    topic: str | None = None
    assigned_agent_name: str | None = None
    assigned_team_id: str | None = None
    assigned_team_name: str | None = None
    # Included for list view
    visitor_name: str | None = None
    last_message: str | None = None
    unread_count: int = 0
    visitor_labels: list[str] = []
    channel_id: str | None = None
    channel_name: str | None = None

    model_config = {"from_attributes": True}


class ConversationDetailResponse(ConversationResponse):
    messages: list["MessageInConversation"] = []


class MessageInConversation(BaseModel):
    id: UUID
    sender_type: str
    sender_name: str | None = None
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


# Fix forward ref
ConversationDetailResponse.model_rebuild()
