"""Knowledge base articles API."""

import logging
import uuid
from pathlib import Path
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from pydantic import BaseModel
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.models.knowledge_base import KnowledgeBaseArticle
from app.services.auth import get_current_agent
from app.services.org_context import get_current_org_id
from app.services.permission_service import require_capability

logger = logging.getLogger(__name__)
router = APIRouter()

UPLOAD_DIR = Path("/app/uploads")
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB


class ArticleCreateRequest(BaseModel):
    title: str
    content: str = ""
    category: str | None = None
    tags: list[str] = []
    widget_ids: list[str] = []
    status: str = "draft"


class ArticleUpdateRequest(BaseModel):
    title: str | None = None
    content: str | None = None
    category: str | None = None
    tags: list[str] | None = None
    widget_ids: list[str] | None = None
    file_urls: list[str] | None = None
    status: str | None = None


def _serialize(article: KnowledgeBaseArticle) -> dict:
    return {
        "id": article.id,
        "title": article.title,
        "content": article.content,
        "category": article.category,
        "tags": article.tags or [],
        "widget_ids": article.widget_ids or [],
        "file_urls": article.file_urls or [],
        "status": article.status,
        "created_at": article.created_at,
        "updated_at": article.updated_at if hasattr(article, "updated_at") else None,
    }


@router.get("")
async def list_articles(
    q: str | None = Query(None, description="Search in title and content"),
    category: str | None = None,
    status: str | None = None,
    _agent: Agent = Depends(require_capability("kb.view")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """List knowledge base articles with optional search."""
    query = select(KnowledgeBaseArticle)
    if org_id is not None:
        query = query.where(KnowledgeBaseArticle.organization_id == org_id)

    if q:
        query = query.where(
            or_(
                KnowledgeBaseArticle.title.ilike(f"%{q}%"),
                KnowledgeBaseArticle.content.ilike(f"%{q}%"),
            )
        )
    if category:
        query = query.where(KnowledgeBaseArticle.category == category)
    if status:
        query = query.where(KnowledgeBaseArticle.status == status)

    query = query.order_by(KnowledgeBaseArticle.created_at.desc())
    result = await db.execute(query)
    articles = result.scalars().all()
    return [_serialize(a) for a in articles]


@router.get("/{article_id}")
async def get_article(
    article_id: UUID,
    _agent: Agent = Depends(require_capability("kb.view")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(KnowledgeBaseArticle).where(KnowledgeBaseArticle.id == article_id)
    if org_id is not None:
        stmt = stmt.where(KnowledgeBaseArticle.organization_id == org_id)
    result = await db.execute(stmt)
    article = result.scalar_one_or_none()
    if not article:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài viết")
    return _serialize(article)


@router.post("")
async def create_article(
    body: ArticleCreateRequest,
    _agent: Agent = Depends(require_capability("kb.edit")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    if body.status not in ("draft", "published"):
        raise HTTPException(status_code=400, detail="Status phải là 'draft' hoặc 'published'")

    article = KnowledgeBaseArticle(
        title=body.title.strip(),
        content=body.content,
        category=body.category,
        tags=body.tags,
        widget_ids=body.widget_ids,
        status=body.status,
    )
    if org_id is not None:
        article.organization_id = org_id
    db.add(article)
    await db.commit()
    await db.refresh(article)
    return _serialize(article)


@router.put("/{article_id}")
async def update_article(
    article_id: UUID,
    body: ArticleUpdateRequest,
    _agent: Agent = Depends(require_capability("kb.edit")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(KnowledgeBaseArticle).where(KnowledgeBaseArticle.id == article_id)
    if org_id is not None:
        stmt = stmt.where(KnowledgeBaseArticle.organization_id == org_id)
    result = await db.execute(stmt)
    article = result.scalar_one_or_none()
    if not article:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài viết")

    if body.status and body.status not in ("draft", "published"):
        raise HTTPException(status_code=400, detail="Status phải là 'draft' hoặc 'published'")

    update_data = body.model_dump(exclude_none=True)
    for field, value in update_data.items():
        setattr(article, field, value)

    await db.commit()
    await db.refresh(article)
    return _serialize(article)


@router.delete("/{article_id}")
async def delete_article(
    article_id: UUID,
    _agent: Agent = Depends(require_capability("kb.edit")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(KnowledgeBaseArticle).where(KnowledgeBaseArticle.id == article_id)
    if org_id is not None:
        stmt = stmt.where(KnowledgeBaseArticle.organization_id == org_id)
    result = await db.execute(stmt)
    article = result.scalar_one_or_none()
    if not article:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài viết")

    await db.delete(article)
    await db.commit()
    return {"message": "Đã xóa bài viết"}


@router.post("/{article_id}/files")
async def upload_file_to_article(
    article_id: UUID,
    file: UploadFile = File(...),
    _agent: Agent = Depends(require_capability("kb.edit")),
    org_id: Optional[UUID] = Depends(get_current_org_id),
    db: AsyncSession = Depends(get_db),
):
    """Upload a file and attach its URL to the article."""
    stmt = select(KnowledgeBaseArticle).where(KnowledgeBaseArticle.id == article_id)
    if org_id is not None:
        stmt = stmt.where(KnowledgeBaseArticle.organization_id == org_id)
    result = await db.execute(stmt)
    article = result.scalar_one_or_none()
    if not article:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài viết")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File vượt quá giới hạn 10MB")

    original_name = file.filename or "upload"
    ext = Path(original_name).suffix.lower()
    unique_name = f"{uuid.uuid4().hex}{ext}"
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    dest = UPLOAD_DIR / unique_name

    try:
        dest.write_bytes(content)
    except OSError as exc:
        logger.exception("Lỗi lưu file: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể lưu file") from exc

    file_url = f"/uploads/{unique_name}"
    current_urls: list = list(article.file_urls or [])
    current_urls.append(file_url)
    article.file_urls = current_urls

    await db.commit()
    await db.refresh(article)
    return {"url": file_url, "file_urls": article.file_urls}
