"""System alerts API — list unread, mark read."""
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select

from app.database import get_db
from app.models.system_alert import SystemAlert
from app.services.auth import get_current_agent

router = APIRouter()


@router.get("/api/alerts")
async def list_alerts(unread: bool = Query(False), db=Depends(get_db), _=Depends(get_current_agent)):
    q = select(SystemAlert).order_by(SystemAlert.created_at.desc()).limit(50)
    if unread:
        q = q.where(SystemAlert.read_at.is_(None))
    rows = (await db.execute(q)).scalars().all()
    return [
        {
            "id": str(r.id),
            "level": r.level,
            "title": r.title,
            "body": r.body,
            "created_at": r.created_at.isoformat() if r.created_at else None,
            "read_at": r.read_at.isoformat() if r.read_at else None,
        }
        for r in rows
    ]


@router.patch("/api/alerts/{alert_id}/read")
async def mark_read(alert_id: UUID, db=Depends(get_db), _=Depends(get_current_agent)):
    a = await db.get(SystemAlert, alert_id)
    if not a:
        raise HTTPException(404)
    a.read_at = datetime.now(timezone.utc)
    await db.commit()
    return {"ok": True}
