"""Cloud-synced designs, favorites and history."""
from __future__ import annotations

from typing import Optional
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..db import Design, FavoriteTemplate, User, get_db
from ..security import get_current_user

router = APIRouter(prefix="/api", tags=["designs"])


class DesignIn(BaseModel):
    remote_id: str = Field(..., max_length=80)
    title: str = Field(..., max_length=200)
    method: str = Field("", max_length=40)
    template_id: str = Field("", max_length=40)
    data_url: str
    is_favorite: bool = False


def _serialize(d: Design) -> dict:
    return {
        "remote_id": d.remote_id,
        "title": d.title,
        "method": d.method,
        "template_id": d.template_id,
        "data_url": d.data_url,
        "is_favorite": d.is_favorite,
        "created_at": d.created_at.isoformat(),
    }


@router.get("/designs")
def list_designs(
    favorites_only: bool = Query(False),
    limit: int = Query(60, ge=1, le=200),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Design).filter(Design.owner_id == user.id)
    if favorites_only:
        q = q.filter(Design.is_favorite.is_(True))
    return {"designs": [_serialize(d) for d in q.order_by(Design.created_at.desc()).limit(limit).all()]}


@router.post("/designs", status_code=201)
def save_design(payload: DesignIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not payload.data_url.startswith(("data:image/", "http://", "https://")):
        raise HTTPException(status_code=400, detail="صيغة التصميم غير صالحة")
    existing = db.query(Design).filter(Design.owner_id == user.id, Design.remote_id == payload.remote_id).first()
    if existing:
        existing.title = payload.title
        existing.data_url = payload.data_url
        existing.is_favorite = payload.is_favorite
        existing.method = payload.method
        existing.template_id = payload.template_id
        db.commit()
        return _serialize(existing)
    d = Design(owner_id=user.id, **payload.model_dump())
    db.add(d)
    db.commit()
    db.refresh(d)
    return _serialize(d)


@router.post("/designs/{remote_id}/favorite")
def toggle_favorite(remote_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    d = db.query(Design).filter(Design.owner_id == user.id, Design.remote_id == remote_id).first()
    if not d:
        raise HTTPException(status_code=404, detail="التصميم غير موجود")
    d.is_favorite = not d.is_favorite
    db.commit()
    return _serialize(d)


@router.delete("/designs/{remote_id}", status_code=204)
def delete_design(remote_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    d = db.query(Design).filter(Design.owner_id == user.id, Design.remote_id == remote_id).first()
    if d:
        db.delete(d)
        db.commit()
    return None


@router.get("/favorites")
def list_favorites(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(FavoriteTemplate).filter(FavoriteTemplate.owner_id == user.id).all()
    return {"favorites": [r.template_id for r in rows]}


@router.post("/favorites/{template_id}")
def sync_favorites(template_id: str, add: bool = True, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(FavoriteTemplate).filter(
        FavoriteTemplate.owner_id == user.id, FavoriteTemplate.template_id == template_id
    )
    row = q.first()
    if add and not row:
        db.add(FavoriteTemplate(owner_id=user.id, template_id=template_id))
        db.commit()
    elif not add and row:
        db.delete(row)
        db.commit()
    return {"template_id": template_id, "favorite": add}
