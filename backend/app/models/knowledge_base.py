"""Knowledge base article model."""

import uuid

from sqlalchemy import Column, String, Text
from sqlalchemy.dialects.postgresql import UUID, JSONB

from app.models.base import Base, TimestampMixin


class KnowledgeBaseArticle(Base, TimestampMixin):
    __tablename__ = "knowledge_base_articles"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String(500), nullable=False)
    content = Column(Text, nullable=False, default="")
    category = Column(String(200), nullable=True)
    tags = Column(JSONB, default=[])
    widget_ids = Column(JSONB, default=[])   # list of widget config IDs this article is attached to
    file_urls = Column(JSONB, default=[])    # list of uploaded file URLs
    status = Column(String(20), default="draft")  # 'draft' | 'published'
