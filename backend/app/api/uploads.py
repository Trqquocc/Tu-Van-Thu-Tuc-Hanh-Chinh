"""File upload API."""

import os
import uuid
import logging
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File

from app.models.agent import Agent
from app.services.auth import get_current_agent

logger = logging.getLogger(__name__)
router = APIRouter()

UPLOAD_DIR = Path("/app/uploads")
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB

ALLOWED_MIME_TYPES = {
    # Images
    "image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml",
    # Documents
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/plain",
}

ALLOWED_EXTENSIONS = {
    ".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg",
    ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".txt",
}


@router.post("")
async def upload_file(
    file: UploadFile = File(...),
    _agent: Agent = Depends(get_current_agent),
):
    """Upload a file (image or document). Max 10MB."""
    # Validate content type
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Loại file không được hỗ trợ: {file.content_type}",
        )

    # Validate extension
    original_name = file.filename or "upload"
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Phần mở rộng không hợp lệ: {ext}")

    # Read and size-check
    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File vượt quá giới hạn 10MB")

    # Generate unique filename preserving extension
    unique_name = f"{uuid.uuid4().hex}{ext}"
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    dest = UPLOAD_DIR / unique_name

    try:
        dest.write_bytes(content)
    except OSError as exc:
        logger.exception("Lỗi lưu file upload: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể lưu file") from exc

    return {
        "url": f"/uploads/{unique_name}",
        "filename": unique_name,
        "original_name": original_name,
        "size": len(content),
        "content_type": file.content_type,
    }
