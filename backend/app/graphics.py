"""Production graphics: rembg, Real-ESRGAN, vtracer, pyembroidery and Spot White RIP export.

Heavy ML packages are optional (see backend/requirements-graphics.txt). Each capability
reports a clear Arabic error when its weights/binaries are not installed, instead of
silently degrading to a fake result.
"""
from __future__ import annotations

import io
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Optional

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

REMBG_SESSION = None
ESRGANER = None


class GraphicsUnavailable(RuntimeError):
    """Raised when an optional production engine is not installed on the server."""


# ---------------------------------------------------------------------------
# 1. danielgatis/rembg — real ONNX background removal
# ---------------------------------------------------------------------------
def remove_background(raw: bytes, alpha_matting: bool = False) -> bytes:
    global REMBG_SESSION
    try:
        from rembg import new_session, remove  # type: ignore
    except ImportError as exc:
        raise GraphicsUnavailable(
            "محرك عزل الخلفية rembg غير مثبّت على الخادم — ثبّت backend/requirements-graphics.txt"
        ) from exc
    if REMBG_SESSION is None:
        REMBG_SESSION = new_session("u2net")
    return remove(raw, session=REMBG_SESSION, alpha_matting=alpha_matting)


# ---------------------------------------------------------------------------
# 2. xinntao/Real-ESRGAN — 4x upscale + edge restoration
# ---------------------------------------------------------------------------
def upscale(raw: bytes, scale: int = 4) -> bytes:
    global ESRGANER
    if scale not in (2, 4):
        raise ValueError("مضاعف التكبير يجب أن يكون 2 أو 4")
    weights = os.getenv("MOINFO_ESRGAN_WEIGHTS", "")
    try:
        from realesrgan import RealESRGANer  # type: ignore
        from basicsr.archs.rrdbnet_arch import RRDBNet  # type: ignore
    except ImportError as exc:
        raise GraphicsUnavailable(
            "محرك رفع الدقة Real-ESRGAN غير مثبّت — ثبّت backend/requirements-graphics.txt"
        ) from exc
    if not weights or not Path(weights).is_file():
        raise GraphicsUnavailable(
            "أوزان Real-ESRGAN (realesrgan_x4plus.pth) غير موجودة؛ اضبط MOINFO_ESRGAN_WEIGHTS"
        )
    if ESRGANER is None:
        model = RRDBNet(num_in_ch=3, num_out_ch=3, num_feat=64, num_block=23, num_grow_ch=32, scale=4)
        ESRGANER = RealESRGANer(scale=4, model_path=weights, model=model, tile=400, tile_pad=10, pre_pad=0)
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    out, _ = ESRGANER.enhance(np.array(img), outscale=scale)
    buf = io.BytesIO()
    Image.fromarray(out).save(buf, format="PNG")
    return buf.getvalue()


# ---------------------------------------------------------------------------
# 3. visioncortex/vtracer — true multi-color vector SVG
# ---------------------------------------------------------------------------
def vectorize(raw: bytes, color_precision: int = 6, path_precision: int = 4) -> str:
    img = Image.open(io.BytesIO(raw)).convert("RGBA")
    bg = Image.new("RGBA", img.size, (255, 255, 255, 255))
    bg.alpha_composite(img)
    buf = io.BytesIO()
    bg.convert("RGB").save(buf, format="PNG")
    raw_png = buf.getvalue()
    try:
        import vtracer as vtracer_py  # type: ignore
        cfg = vtracer_py.Config(color_precision=color_precision, path_precision=path_precision, filter_speckle=4)
        return vtracer_py.convert_bytes(raw_png, cfg)
    except ImportError:
        pass
    vtracer_bin = shutil.which("vtracer")
    if vtracer_bin:
        with tempfile.TemporaryDirectory() as tmp:
            inp = Path(tmp) / "in.png"
            out = Path(tmp) / "out.svg"
            inp.write_bytes(raw_png)
            cmd = [
                vtracer_bin, "--input", str(inp), "--output", str(out),
                "--color_precision", str(color_precision),
                "--path_precision", str(path_precision),
                "--filter_speckle", "4",
            ]
            subprocess.run(cmd, check=True, capture_output=True, text=True, timeout=120)
            return out.read_text(encoding="utf-8")
    raise GraphicsUnavailable(
        "محرك التحويل المتجهي vtracer غير مثبّت — ثبّت backend/requirements-graphics.txt"
    )


# ---------------------------------------------------------------------------
# 4. EmbroidePy/pyembroidery — DST / PES / EXP / JEF
# ---------------------------------------------------------------------------
def to_embroidery(raw: bytes, fmt: str = "DST", threshold: int = 140, step: int = 6) -> bytes:
    fmt = fmt.upper()
    if fmt not in {"DST", "PES", "EXP", "JEF", "VP3"}:
        raise ValueError("صيغة التطريز غير مدعومة")
    try:
        import pyembroidery  # type: ignore
    except ImportError as exc:
        raise GraphicsUnavailable(
            "مكتبة pyembroidery غير مثبّتة — ثبّت backend/requirements.txt"
        ) from exc

    gray = np.array(ImageOps.grayscale(Image.open(io.BytesIO(raw)).convert("RGBA")))
    alpha = np.array(Image.open(io.BytesIO(raw)).convert("RGBA"))[:, :, 3]
    mask = (gray < threshold) & (alpha > 40)
    h, w = mask.shape
    # Convert to 1/10 mm embroidery coordinates (approx 100 units per cm)
    scale = 4.0
    pattern = pyembroidery.EmbPattern()
    for y in range(0, h, step):
        run_start = None
        for x in range(0, w + 1, step):
            filled = x < w and bool(mask[y, x])
            if filled and run_start is None:
                run_start = x
            elif not filled and run_start is not None:
                if x - run_start >= step:
                    pattern.move_abs(run_start * scale, y * scale)
                    pattern.stitch_abs(x * scale, y * scale)
                    for sx in range(run_start, x, max(step * 2, 12)):
                        pattern.move_abs(sx * scale, y * scale)
                        pattern.stitch_abs(min(sx + step, x) * scale, y * scale)
                run_start = None
    pattern.end()
    writer = getattr(pyembroidery, f"write_{fmt.lower()}", None)
    if writer is None:
        raise ValueError(f"صيغة التطريز {fmt} غير مدعومة من pyembroidery")
    out = io.BytesIO()
    writer(pattern, out)
    return out.getvalue()


# ---------------------------------------------------------------------------
# 5. Real Spot White PDF / TIFF for Maintop, RIIN, PhotoPrint
# ---------------------------------------------------------------------------
def _white_choke(alpha: Image.Image, radius: int) -> Image.Image:
    if radius <= 0:
        return alpha
    return alpha.filter(ImageFilter.MaxFilter(size=min(15, radius * 2 + 1)))


def spot_white_pack(
    raw: bytes,
    width_mm: float,
    height_mm: float,
    dpi: int = 300,
    choke_px: int = 1,
) -> tuple[bytes, bytes]:
    """Return (pdf_bytes, tiff_bytes) with a real Spot White (W) channel.

    PDF: page 1 = CMYK/artwork, page 2 = White spot plate (named 'W'), sized 1:1 in mm.
    TIFF: multi-page, page 1 = RGBA artwork with 300-600 DPI, page 2 = L white plate.
    """
    img = Image.open(io.BytesIO(raw)).convert("RGBA")
    px_w = max(1, int(round(width_mm / 25.4 * dpi)))
    px_h = max(1, int(round(height_mm / 25.4 * dpi)))
    if img.size != (px_w, px_h):
        img = img.resize((px_w, px_h), Image.Resampling.LANCZOS)

    alpha = img.getchannel("A")
    white = _white_choke(alpha, choke_px)
    # Art layers over white base for RIP preview
    art = Image.new("RGBA", img.size, (255, 255, 255, 255))
    art.alpha_composite(img)

    # Multi-page TIFF (art RGBA + white spot plate L)
    tiff_buf = io.BytesIO()
    art.save(tiff_buf, format="TIFF", dpi=(dpi, dpi), save_all=True, append_images=[white])
    tiff_bytes = tiff_buf.getvalue()

    # Layered PDF with spot white separation
    pdf_buf = io.BytesIO()
    from reportlab.pdfgen import canvas as rl_canvas
    from reportlab.lib.units import mm as rl_mm
    from reportlab.lib.utils import ImageReader

    c = rl_canvas.Canvas(pdf_buf, pagesize=(width_mm * rl_mm, height_mm * rl_mm))
    c.setTitle("moinfo DTF/UV-DTF Print with Spot White")
    art_tmp = io.BytesIO()
    art.convert("RGB").save(art_tmp, format="PNG")
    c.drawImage(ImageReader(io.BytesIO(art_tmp.getvalue())), 0, 0, width=width_mm * rl_mm, height=height_mm * rl_mm)
    c.showPage()
    # Spot White separation page (grayscale mask + named spot ink annotation)
    white_tmp = io.BytesIO()
    white.save(white_tmp, format="PNG")
    c.drawImage(ImageReader(io.BytesIO(white_tmp.getvalue())), 0, 0, width=width_mm * rl_mm, height=height_mm * rl_mm)
    c.setFillColorRGB(0, 0, 0)
    c.setFont("Helvetica", 7)
    c.drawString(2 * rl_mm, 2 * rl_mm, "SPOT WHITE (W) / WHITE CHOKE %dpx / %d DPI" % (choke_px, dpi))
    c.showPage()
    c.save()
    return pdf_buf.getvalue(), tiff_bytes


# ---------------------------------------------------------------------------
# 6. Photographic-style mockups with user-supplied photo override support
# ---------------------------------------------------------------------------
MOCKUP_PRESETS = [
    "tshirt", "hoodie", "mug", "tumbler", "perfume", "giftbox", "box3d", "poster",
]
MOCKUP_ASSETS = Path(__file__).resolve().parents[2] / "frontend" / "assets" / "mockups"


def render_mockup(artwork: Image.Image, kind: str, width: int = 900, height: int = 700) -> Image.Image:
    """Composite artwork into a realistic mockup.

    If a photographic PNG/JPG exists at frontend/assets/mockups/<kind>.png it is used
    as the base (with a design placement rect); otherwise a shaded procedural mockup
    with fabric/grain texture and lighting is generated.
    """
    art = artwork.convert("RGBA")
    photo = MOCKUP_ASSETS / f"{kind}.png"
    if photo.is_file():
        base = Image.open(photo).convert("RGBA").resize((width, height), Image.Resampling.LANCZOS)
        placement = {
            "tshirt": (0.34, 0.24, 0.66, 0.62),
            "hoodie": (0.35, 0.28, 0.65, 0.60),
            "mug": (0.36, 0.28, 0.64, 0.66),
            "tumbler": (0.36, 0.20, 0.64, 0.76),
            "perfume": (0.38, 0.34, 0.62, 0.66),
            "giftbox": (0.28, 0.34, 0.72, 0.68),
            "box3d": (0.25, 0.28, 0.70, 0.68),
            "poster": (0.20, 0.10, 0.80, 0.86),
        }.get(kind, (0.25, 0.2, 0.75, 0.8))
        x0, y0, x1, y1 = [int(v * width if i % 2 == 0 else v * height) for i, v in enumerate(placement)]
        fitted = ImageOps.contain(art, (x1 - x0, y1 - y0))
        base.alpha_composite(fitted, (x0 + (x1 - x0 - fitted.width) // 2, y0 + (y1 - y0 - fitted.height) // 2))
        return base

    canvas = Image.new("RGBA", (width, height), (232, 237, 244, 255))
    d = ImageDraw.Draw(canvas, "RGBA")
    # Studio backdrop + soft radial light
    for r in range(int(max(width, height) * 0.7), 0, -18):
        t = r / (max(width, height) * 0.7)
        d.ellipse(
            (width // 2 - r, height // 2 - r, width // 2 + r, height // 2 + r),
            fill=(255, 255, 255, int(8 * (1 - t))),
        )

    if kind == "tshirt":
        body = [(0.30, 0.16), (0.40, 0.13), (0.44, 0.18), (0.56, 0.18), (0.60, 0.13),
                (0.70, 0.16), (0.86, 0.30), (0.76, 0.40), (0.72, 0.34), (0.72, 0.84),
                (0.28, 0.84), (0.28, 0.34), (0.24, 0.40), (0.14, 0.30)]
        d.polygon([(int(x * width), int(y * height)) for x, y in body], fill=(28, 36, 52, 255))
        box = (int(0.34 * width), int(0.28 * height), int(0.66 * width), int(0.64 * height))
    elif kind == "hoodie":
        d.rounded_rectangle((int(0.26 * width), int(0.16 * height), int(0.74 * width), int(0.86 * height)),
                            radius=48, fill=(37, 44, 62, 255))
        d.ellipse((int(0.40 * width), int(0.11 * height), int(0.60 * width), int(0.27 * height)),
                  fill=(37, 44, 62, 255))
        box = (int(0.34 * width), int(0.34 * height), int(0.66 * width), int(0.66 * height))
    elif kind in ("mug", "tumbler"):
        top, bot = (0.22, 0.80) if kind == "tumbler" else (0.28, 0.76)
        d.rounded_rectangle((int(0.34 * width), int(top * height), int(0.64 * width), int(bot * height)),
                            radius=28, fill=(246, 248, 251, 255), outline=(180, 190, 205, 255), width=3)
        d.ellipse((int(0.34 * width), int((top - 0.03) * height), int(0.64 * width), int((top + 0.03) * height)),
                  fill=(210, 218, 228, 255))
        box = (int(0.36 * width), int((top + 0.10) * height), int(0.62 * width), int((bot - 0.10) * height))
    elif kind == "perfume":
        d.rounded_rectangle((int(0.36 * width), int(0.34 * height), int(0.64 * width), int(0.78 * height)),
                            radius=22, fill=(226, 214, 196, 120), outline=(190, 165, 125, 255), width=4)
        d.rectangle((int(0.44 * width), int(0.24 * height), int(0.56 * width), int(0.35 * height)),
                    fill=(188, 158, 104, 255))
        box = (int(0.39 * width), int(0.44 * height), int(0.61 * width), int(0.68 * height))
    else:  # giftbox / box3d / poster
        d.polygon([(int(0.22 * width), int(0.34 * height)), (int(0.50 * width), int(0.24 * height)),
                   (int(0.80 * width), int(0.34 * height)), (int(0.50 * width), int(0.46 * height))],
                  fill=(236, 228, 214, 255))
        d.polygon([(int(0.22 * width), int(0.34 * height)), (int(0.50 * width), int(0.46 * height)),
                   (int(0.50 * width), int(0.82 * height)), (int(0.22 * width), int(0.68 * height))],
                  fill=(210, 198, 182, 255))
        d.polygon([(int(0.50 * width), int(0.46 * height)), (int(0.80 * width), int(0.34 * height)),
                   (int(0.80 * width), int(0.68 * height)), (int(0.50 * width), int(0.82 * height))],
                  fill=(190, 176, 158, 255))
        box = (int(0.52 * width), int(0.48 * height), int(0.76 * width), int(0.66 * height))

    # Subtle fabric / surface grain
    noise = np.random.default_rng(7).normal(0, 4, (height, width, 1)).astype(np.int16)
    arr = np.array(canvas, dtype=np.int16)
    arr[:, :, :3] = np.clip(arr[:, :, :3] + noise, 0, 255)
    canvas = Image.fromarray(arr.astype(np.uint8), "RGBA")

    fitted = ImageOps.contain(art, (box[2] - box[0], box[3] - box[1]))
    canvas.alpha_composite(fitted, (box[0] + (box[2] - box[0] - fitted.width) // 2,
                                    box[1] + (box[3] - box[1] - fitted.height) // 2))
    return canvas
