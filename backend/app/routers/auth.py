"""JWT account registration, login and usage/credit plans."""
from __future__ import annotations

from pydantic import BaseModel, EmailStr, Field
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from ..config import FREE_CREDITS, PAID_CREDITS, RATE_LIMIT_PER_MINUTE
from ..db import User, get_db
from ..security import create_access_token, get_current_user, hash_password, limiter, client_key, verify_password

router = APIRouter(prefix="/api", tags=["auth"])


class RegisterIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UpgradeIn(BaseModel):
    plan: str = Field(..., pattern="^(free|pro)$")


def _public(user: User) -> dict:
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "plan": user.plan,
        "credits": user.credits,
        "created_at": user.created_at.isoformat(),
    }


@router.post("/auth/register", status_code=201)
def register(payload: RegisterIn, request: Request, db: Session = Depends(get_db)):
    limiter.check(client_key(request, "auth"), limit=min(10, RATE_LIMIT_PER_MINUTE))
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="البريد الإلكتروني مسجّل مسبقاً")
    user = User(name=payload.name.strip(), email=email, password_hash=hash_password(payload.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"access_token": create_access_token(user.id, user.email), "token_type": "bearer", "user": _public(user)}


@router.post("/auth/login")
def login(payload: LoginIn, request: Request, db: Session = Depends(get_db)):
    limiter.check(client_key(request, "auth"), limit=min(15, RATE_LIMIT_PER_MINUTE))
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="البريد الإلكتروني أو كلمة المرور غير صحيحة")
    return {"access_token": create_access_token(user.id, user.email), "token_type": "bearer", "user": _public(user)}


@router.get("/auth/me")
def me(user: User = Depends(get_current_user)):
    return _public(user)


@router.get("/account")
def account(user: User = Depends(get_current_user)):
    return {
        "user": _public(user),
        "plans": {
            "free": {"credits": FREE_CREDITS, "monthly_ai_generations": 30},
            "pro": {"credits": PAID_CREDITS, "monthly_ai_generations": 500},
        },
    }


@router.post("/account/plan")
def set_plan(payload: UpgradeIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Demo plan switch; connect to a payment provider before production billing."""
    user.plan = payload.plan
    user.credits = PAID_CREDITS if payload.plan == "pro" else FREE_CREDITS
    db.commit()
    db.refresh(user)
    return _public(user)
