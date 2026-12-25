"""moinfo AI Studio — FastAPI application entrypoint."""
from __future__ import annotations

import io
import os
import sys
from contextlib import asynccontextmanager
from typing import Optional

_BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps
from pydantic import BaseModel

from app import config, graphics
from app.ai_proxy import router as ai_router
from app.db import init_db
from app.routers.auth import router as auth_router
from app.routers.designs import router as designs_router
from app.routers.production import router as production_router
from app.routers.skills import router as skills_router
from app.templates_data import TEMPLATES


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="moinfo AI Studio API",
    description=(
        "واجهة Python (FastAPI) لاستوديو moinfo مع 93 قالباً، خادم توليد آمن، "
        "حسابات ورصيد، مهام غير متزامنة، وتصدير إنتاجي بقناة Spot White."
    ),
    version="3.0.0",
    contact={"name": "محمد عيد الحميد حسن", "email": "moinfo444@gmail.com"},
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))


@app.middleware("http")
async def cache_static(request, call_next):
    response = await call_next(request)
    path = request.url.path
    if path.startswith(("/css/", "/js/", "/assets/fonts/", "/vendor/")):
        max_age = 604800 if "/assets/fonts/" in path else 3600
        response.headers["Cache-Control"] = f"public, max-age={max_age}"
    elif path == "/" or path.endswith(".html"):
        response.headers["Cache-Control"] = "no-cache"
    return response


app.include_router(auth_router)
app.include_router(designs_router)
app.include_router(skills_router)
app.include_router(ai_router)
app.include_router(production_router)


class PromptRequest(BaseModel):
    template_id: str
    text: str = "moinfo"
    print_size: str = "30x40cm"
    dpi: int = 300


def _knockout_white(img: Image.Image, threshold: int = 225) -> Image.Image:
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.uint8)
    mask = (arr[:, :, 0] >= threshold) & (arr[:, :, 1] >= threshold) & (arr[:, :, 2] >= threshold)
    arr[mask, 3] = 0
    return Image.fromarray(arr, mode="RGBA")


def _apply_bw(img: Image.Image, threshold: int = 135, transparent_bg: bool = False) -> Image.Image:
    arr = np.array(ImageOps.grayscale(img), dtype=np.uint8)
    out = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
    dark = arr < threshold
    out[dark] = [8, 16, 32, 255]
    if not transparent_bg:
        out[~dark] = [255, 255, 255, 255]
    return Image.fromarray(out, mode="RGBA")


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "brand": "moinfo",
        "version": "3.0.0",
        "templates_count": len(TEMPLATES),
        "providers": {
            "openai": bool(config.OPENAI_API_KEY),
            "huggingface": bool(config.HUGGINGFACE_API_KEY),
            "stability": bool(config.STABILITY_API_KEY),
            "online_free": config.POLLINATIONS_ENABLED,
        },
    }


@app.get("/api/templates")
def list_templates(method: Optional[str] = None):
    if method:
        return {"templates": [t for t in TEMPLATES if t["method"].lower() == method.lower()]}
    return {"templates": TEMPLATES}


@app.post("/api/prompt-builder")
def build_prompt(req: PromptRequest):
    tpl = next((t for t in TEMPLATES if t["id"] == req.template_id), None)
    if not tpl:
        raise HTTPException(status_code=404, detail="القالب غير موجود")
    return {
        "template_id": tpl["id"],
        "method": tpl["method"],
        "prompt": f"{tpl['promptEn'].replace('{TEXT}', req.text)}, size {req.print_size}, {req.dpi} DPI",
    }


@app.post("/api/process-image")
async def process_image(
    file: UploadFile = File(...),
    effect: str = Form("extract"),
    contrast: float = Form(0.55),
    mirror: bool = Form(False),
    spot_white: bool = Form(False),
    transparent_bg: bool = Form(True),
    dpi: int = Form(300),
):
    raw = await file.read()
    if len(raw) > config.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(status_code=413, detail="حجم الملف كبير جداً")
    img = Image.open(io.BytesIO(raw))
    engine = "pillow"

    if effect in ("bw", "car-black", "car-black-single"):
        out = _apply_bw(img, threshold=int(60 + contrast * 150), transparent_bg=transparent_bg)
    elif effect == "extract":
        try:
            ai_out = graphics.remove_background(raw)
            out = Image.open(io.BytesIO(ai_out)).convert("RGBA")
            engine = "rembg-onnx"
        except graphics.GraphicsUnavailable:
            out = _knockout_white(img, int(185 + (1 - contrast) * 55))
    elif effect == "pop":
        out = ImageOps.posterize(ImageEnhance.Color(img.convert("RGB")).enhance(2.0), bits=3).convert("RGBA")
    elif effect == "puff":
        emb = img.convert("RGB").filter(ImageFilter.EMBOSS)
        out = Image.blend(img.convert("RGB"), emb, alpha=0.35).convert("RGBA")
    elif effect == "embroidery":
        out = img.convert("RGBA")
        ov = Image.new("RGBA", out.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        for y in range(0, out.height, 10):
            for x in range(0, out.width, 20):
                d.line([(x, y), (x + 10, y + 6)], fill=(255, 255, 255, 75), width=1)
        out = Image.alpha_composite(out, ov)
    else:
        out = img.convert("RGBA")

    if spot_white:
        arr = np.array(out, dtype=np.uint8)
        arr[arr[:, :, 3] > 25, :3] = [248, 250, 252]
        out = Image.fromarray(arr, mode="RGBA")
    if mirror:
        out = ImageOps.mirror(out)

    buf = io.BytesIO()
    out.save(buf, format="PNG", dpi=(dpi, dpi))
    buf.seek(0)
    return StreamingResponse(buf, media_type="image/png", headers={"X-Moinfo-Engine": engine})


if os.path.isdir(FRONTEND_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
else:
    @app.get("/")
    def root():
        return JSONResponse({"service": "moinfo AI Studio API"})
