"""Async production jobs: rembg, Real-ESRGAN, vtracer, pyembroidery, Spot White, Mockups."""
from __future__ import annotations

import io
import os
import shutil
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from PIL import Image

from .. import config, graphics
from ..db import User
from ..jobs import get_job, result_file, set_progress, submit
from ..security import optional_user

router = APIRouter(prefix="/api", tags=["production"])

ALLOWED_OPS = {"rembg", "upscale", "vectorize", "embroidery", "spot-white"}


@router.get("/production/capabilities")
def capabilities():
    try:
        import rembg  # noqa: F401
        rembg_ok = True
    except ImportError:
        rembg_ok = False
    try:
        import realesrgan  # noqa: F401
        esrgan_ok = bool(os.getenv("MOINFO_ESRGAN_WEIGHTS"))
    except ImportError:
        esrgan_ok = False
    try:
        import pyembroidery  # noqa: F401
        emb_ok = True
    except ImportError:
        emb_ok = False
    try:
        import vtracer  # noqa: F401
        vtracer_ok = True
    except ImportError:
        vtracer_ok = bool(shutil.which("vtracer"))
    return {
        "rembg": rembg_ok,
        "upscale": esrgan_ok,
        "vectorize": vtracer_ok,
        "embroidery": emb_ok,
        "spot_white": True,
        "mockups": graphics.MOCKUP_PRESETS,
    }


@router.post("/production/submit")
async def submit_production(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    operation: str = Form(...),
    fmt: str = Form("DST"),
    scale: int = Form(4),
    width_mm: float = Form(300.0),
    height_mm: float = Form(400.0),
    dpi: int = Form(300),
    choke_px: int = Form(1),
    mockup_kind: str = Form("tshirt"),
    user: Optional[User] = Depends(optional_user),
):
    operation = operation.lower().strip()
    if operation not in ALLOWED_OPS:
        raise HTTPException(status_code=400, detail="عملية غير مدعومة")
    raw = await file.read()
    if len(raw) > config.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(status_code=413, detail=f"حجم الملف يتجاوز {config.MAX_UPLOAD_MB}MB")
    try:
        Image.open(io.BytesIO(raw)).verify()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="ملف الصورة غير صالح") from exc

    def job_fn(job_id: str) -> dict:
        set_progress(job_id, 0.15, "جاري تحميل محرك المعالجة...")
        if operation == "rembg":
            out = graphics.remove_background(raw)
            filename, mime = "cutout.png", "image/png"
        elif operation == "upscale":
            out = graphics.upscale(raw, scale=scale)
            filename, mime = f"upscaled-{scale}x.png", "image/png"
        elif operation == "vectorize":
            svg = graphics.vectorize(raw)
            out = svg.encode("utf-8")
            filename, mime = "vector.svg", "image/svg+xml"
        elif operation == "embroidery":
            out = graphics.to_embroidery(raw, fmt=fmt)
            filename, mime = f"embroidered.{fmt.lower()}", "application/octet-stream"
        else:  # spot-white
            set_progress(job_id, 0.55, "جاري توليد قناة الأبيض Spot White...")
            pdf, tiff = graphics.spot_white_pack(raw, width_mm, height_mm, dpi, choke_px)
            path_pdf = result_file(job_id, "spot-white.pdf")
            path_tiff = result_file(job_id, "spot-white.tiff")
            with open(path_pdf, "wb") as f:
                f.write(pdf)
            with open(path_tiff, "wb") as f:
                f.write(tiff)
            return {
                "download_url": f"/api/jobs/{job_id}/download?file=spot-white.pdf",
                "files": [
                    {"name": "spot-white.pdf", "url": f"/api/jobs/{job_id}/download?file=spot-white.pdf"},
                    {"name": "spot-white.tiff", "url": f"/api/jobs/{job_id}/download?file=spot-white.tiff"},
                ],
                "width_mm": width_mm, "height_mm": height_mm, "dpi": dpi, "choke_px": choke_px,
            }
        set_progress(job_id, 0.8, "جاري حفظ الملف النهائي...")
        path = result_file(job_id, filename)
        with open(path, "wb") as f:
            f.write(out)
        return {"download_url": f"/api/jobs/{job_id}/download?file={filename}", "filename": filename, "media_type": mime}

    job_id = submit(background, f"production-{operation}", job_fn, user.id if user else None)
    return {"job_id": job_id, "status": "queued"}


@router.get("/jobs/{job_id}")
def job_status(job_id: str):
    return get_job(job_id)


@router.get("/jobs/{job_id}/download")
def download_job_file(job_id: str, file: str):
    get_job(job_id)  # validate existence
    try:
        path = result_file(job_id, file)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    import os
    if not os.path.isfile(path):
        raise HTTPException(status_code=404, detail="الملف غير موجود")
    return FileResponse(path, filename=file)


@router.post("/production/mockup")
async def production_mockup(
    file: UploadFile = File(...),
    kind: str = Form("tshirt"),
):
    if kind not in graphics.MOCKUP_PRESETS:
        raise HTTPException(status_code=400, detail="نوع Mockup غير مدعوم")
    raw = await file.read()
    art = Image.open(io.BytesIO(raw)).convert("RGBA")
    out = graphics.render_mockup(art, kind)
    buf = io.BytesIO()
    out.save(buf, format="PNG", optimize=True)
    buf.seek(0)
    return StreamingResponse(buf, media_type="image/png", headers={"Cache-Control": "no-store"})
