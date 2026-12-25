"""Cloud-synced GitHub skills library."""
from __future__ import annotations

from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..db import Skill, User, get_db
from ..security import get_current_user

router = APIRouter(prefix="/api", tags=["skills"])


class SkillIn(BaseModel):
    name: str = Field(..., max_length=200)
    url: str = Field(..., max_length=500)
    description: str = Field("", max_length=4000)
    benefit: str = Field("", max_length=2000)


def _serialize(s: Skill) -> dict:
    return {
        "id": s.id,
        "name": s.name,
        "url": s.url,
        "description": s.description,
        "benefit": s.benefit,
        "created_at": s.created_at.isoformat(),
    }


@router.get("/skills")
def list_skills(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"skills": [_serialize(s) for s in db.query(Skill).filter(Skill.owner_id == user.id).all()]}


@router.post("/skills", status_code=201)
def add_skill(payload: SkillIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not payload.url.startswith("https://github.com/"):
        raise HTTPException(status_code=400, detail="يجب أن يكون الرابط من github.com")
    existing = db.query(Skill).filter(Skill.owner_id == user.id, Skill.url == payload.url).first()
    if existing:
        return _serialize(existing)
    s = Skill(owner_id=user.id, **payload.model_dump())
    db.add(s)
    db.commit()
    db.refresh(s)
    return _serialize(s)


@router.delete("/skills/{skill_id}", status_code=204)
def delete_skill(skill_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s = db.query(Skill).filter(Skill.id == skill_id, Skill.owner_id == user.id).first()
    if s:
        db.delete(s)
        db.commit()
    return None
