"""Secure server-side AI generation proxy. API keys live only in environment variables."""
from __future__ import annotations

import asyncio
import base64
import io
import random
from typing import Optional

import httpx
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from PIL import Image
from pydantic import BaseModel, Field

from . import ai_styles, config
from .db import User
from .jobs import submit
from .security import ai_limiter, client_key, optional_user

router = APIRouter(prefix="/api", tags=["ai"])


class GenerateRequest(BaseModel):
    prompt: str = Field(..., min_length=2, max_length=4000)
    provider: str = Field("online-free", pattern="^(online-free|openai|huggingface|stability)$")
    template_id: str = ""
    text: str = ""
    size: str = "1024x1024"
    style: str = "auto"
    variations: int = Field(1, ge=1, le=4)
    diversity: bool = True
    seed: Optional[int] = None
    async_mode: bool = False


def _configured(provider: str) -> bool:
    return {
        "openai": bool(config.OPENAI_API_KEY),
        "huggingface": bool(config.HUGGINGFACE_API_KEY),
        "stability": bool(config.STABILITY_API_KEY),
    }.get(provider, True)


def _pick_provider(requested: str) -> str:
    """Fall back to free online generation when the requested provider has no server key."""
    if requested != "online-free" and not _configured(requested):
        return "online-free"
    return requested


async def _call_provider(provider: str, prompt: str, size: str, seed: Optional[int] = None) -> bytes:
    seed = seed if seed is not None else random.SystemRandom().randint(1, 999_999_999)
    timeout = httpx.Timeout(90.0, connect=10.0)
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            if provider == "openai":
                res = await client.post(
                    "https://api.openai.com/v1/images/generations",
                    headers={"Authorization": f"Bearer {config.OPENAI_API_KEY}"},
                    json={"model": "gpt-image-1", "prompt": prompt, "size": size},
                )
                if res.status_code in (401, 403):
                    raise HTTPException(status_code=503, detail="مفتاح OpenAI على الخادم غير صالح أو منتهي الصلاحية")
                if res.status_code == 429:
                    raise HTTPException(status_code=429, detail="انتهت حصة OpenAI API على الخادم")
                res.raise_for_status()
                item = res.json()["data"][0]
                if item.get("b64_json"):
                    return base64.b64decode(item["b64_json"])
                return (await client.get(item["url"])).content

            if provider == "huggingface":
                res = await client.post(
                    "https://api-inference.huggingface.co/models/black-forest-labs/FLUX.1-schnell",
                    headers={"Authorization": f"Bearer {config.HUGGINGFACE_API_KEY}"},
                    json={"inputs": prompt},
                )
                if res.status_code in (401, 403):
                    raise HTTPException(status_code=503, detail="مفتاح Hugging Face على الخادم غير صالح")
                if res.status_code == 429:
                    raise HTTPException(status_code=429, detail="انتهت حصة Hugging Face API")
                if res.status_code == 503:
                    raise HTTPException(status_code=503, detail="نموذج Flux على Hugging Face مشغول حالياً، أعد المحاولة")
                res.raise_for_status()
                return res.content

            if provider == "stability":
                res = await client.post(
                    "https://api.stability.ai/v2beta/stable-image/generate/core",
                    headers={
                        "Authorization": f"Bearer {config.STABILITY_API_KEY}",
                        "Accept": "image/*",
                    },
                    files={"none": ("", b"")},
                    data={"prompt": prompt, "output_format": "png", "seed": str(seed)},
                )
                if res.status_code in (401, 403):
                    raise HTTPException(status_code=503, detail="مفتاح Stability AI على الخادم غير صالح")
                if res.status_code == 429:
                    raise HTTPException(status_code=429, detail="انتهت حصة Stability AI")
                res.raise_for_status()
                return res.content

            # Free internet-only fallback (no API key)
            if not config.POLLINATIONS_ENABLED:
                raise HTTPException(status_code=503, detail="الوضع المجاني معطّل في إعدادات الخادم")
            res = await client.get(
                "https://image.pollinations.ai/prompt/" + httpx.URL(path=prompt).raw_path.decode().lstrip("/"),
                params={"width": 1024, "height": 768, "nologo": "true", "seed": seed},
            )
            res.raise_for_status()
            return res.content
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="انتهت مهلة مزوّد التوليد، حاول مجدداً")
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=502, detail=f"فشل مزوّد التوليد ({exc.response.status_code})")


def _normalize_png(raw: bytes) -> str:
    img = Image.open(io.BytesIO(raw)).convert("RGBA")
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def _charge(user: Optional[User], provider: str) -> Optional[int]:
    if user is None:
        return None
    # Free proxy does not consume paid credits; advanced providers consume 1 credit
    if provider == "online-free":
        return user.credits
    if user.credits <= 0:
        raise HTTPException(status_code=402, detail="انتهى رصيد التوليد في حسابك")
    from .db import SessionLocal
    db = SessionLocal()
    try:
        u = db.get(User, user.id)
        u.credits -= 1
        db.commit()
        return u.credits
    finally:
        db.close()


@router.get("/ai/styles")
def get_ai_styles():
    """Art-direction presets used to diversify generated designs."""
    return {"styles": ai_styles.list_styles(), "auto": True}


@router.post("/generate-ai")
async def generate_ai(
    req: GenerateRequest,
    request: Request,
    background: BackgroundTasks,
    user: Optional[User] = Depends(optional_user),
):
    ai_limiter.check(client_key(request, "ai"), limit=config.AI_RATE_LIMIT_PER_MINUTE)
    provider = _pick_provider(req.provider)
    remaining = _charge(user, provider)
    specs = ai_styles.compose_variations(
        req.prompt, count=req.variations, style_id=req.style,
        diversity=req.diversity, seed=req.seed,
    )

    if req.async_mode:
        def job_fn(job_id: str) -> dict:
            from .jobs import set_progress
            variants = []
            total = len(specs)
            for idx, spec in enumerate(specs):
                set_progress(job_id, 0.15 + (idx / total) * 0.75,
                             f"جاري التوليد ({idx + 1}/{total}) — {spec['label_ar']}...")
                raw = asyncio.run(_call_provider(provider, spec["prompt"], req.size, spec["seed"]))
                variants.append({
                    "image_data": _normalize_png(raw),
                    "style_id": spec["style_id"],
                    "label_ar": spec["label_ar"],
                    "seed": spec["seed"],
                })
            set_progress(job_id, 0.95, "جاري تجهيز التنويعات...")
            return {
                "provider": provider, "variants": variants,
                "image_data": variants[0]["image_data"],
                "credits_remaining": remaining,
            }

        return {"job_id": submit(background, "generate-ai", job_fn, user.id if user else None)}

    variants = []
    for spec in specs:
        raw = await _call_provider(provider, spec["prompt"], req.size, spec["seed"])
        variants.append({
            "image_data": _normalize_png(raw),
            "style_id": spec["style_id"],
            "label_ar": spec["label_ar"],
            "seed": spec["seed"],
        })
    return {
        "provider": provider,
        "image_data": variants[0]["image_data"],
        "variants": variants,
        "style_id": variants[0]["style_id"],
        "label_ar": variants[0]["label_ar"],
        "credits_remaining": remaining,
    }
