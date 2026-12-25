"""Diverse art-direction engine so every AI generation produces a distinct look.

Instead of sending the same template prompt repeatedly (which yields near-identical
images), each request/variation is composed with a different visual direction,
palette, lighting, surface texture, composition and random seed.
"""
from __future__ import annotations

import random
from collections import deque
from threading import Lock
from typing import Optional

_rng = random.SystemRandom()
_recent: deque[str] = deque(maxlen=4)
_lock = Lock()

STYLES: list[dict] = [
    {
        "id": "editorial-photo",
        "label_ar": "تصوير استوديو تحريري",
        "prompt": "high-end editorial studio product photography, softbox key light, subtle rim light, crisp micro-detail, natural fabric weave, shallow depth of field, magazine cover quality",
        "palette": "warm ivory, charcoal, muted terracotta",
    },
    {
        "id": "neon-cyber",
        "label_ar": "نيون سايبربانك",
        "prompt": "neon cyberpunk aesthetic, ultraviolet and electric cyan rim lighting, dark glossy surfaces, atmospheric haze, bold high-contrast reflections, futuristic graphic energy",
        "palette": "electric violet, cyan, deep midnight",
    },
    {
        "id": "flat-vector",
        "label_ar": "متجه مسطّح حديث",
        "prompt": "clean modern flat vector illustration, geometric precision, bold simplified silhouettes, balanced negative space, screen-print ready shapes, crisp edges",
        "palette": "deep indigo, mint, coral",
    },
    {
        "id": "isometric-3d",
        "label_ar": "ثلاثي الأبعاد إيزومتري",
        "prompt": "isometric 3D render, matte clay and soft glass materials, studio ambient occlusion, playful geometric composition, octane render, clean pastel backdrop",
        "palette": "lavender, sage, buttercream",
    },
    {
        "id": "watercolor-ink",
        "label_ar": "ألوان مائية وحبر",
        "prompt": "expressive watercolor and fine ink illustration, organic pigment blooms, hand-painted texture, delicate linework, airy paper grain, artistic imperfections",
        "palette": "dusty rose, indigo wash, sand",
    },
    {
        "id": "retro-vintage",
        "label_ar": "ريترو كلاسيكي",
        "prompt": "vintage 1970s screen-printed poster, warm faded ink, halftone grain, distressed texture, retro typography energy, sun-bleached color separation",
        "palette": "burnt sienna, mustard, cream",
    },
    {
        "id": "street-graffiti",
        "label_ar": "ستريت وغرافيتي",
        "prompt": "urban streetwear graffiti art, bold expressive brush strokes, spray paint overspray, layered stencil textures, dynamic diagonal energy, raw concrete backdrop",
        "palette": "acid lime, magenta, ink black",
    },
    {
        "id": "minimal-luxury",
        "label_ar": "فخامة مينيمال",
        "prompt": "quiet luxury minimalist design, fine metallic foil accents, generous negative space, refined monochrome hierarchy, embossed paper texture, gallery-grade elegance",
        "palette": "obsidian, champagne gold, pearl",
    },
    {
        "id": "pop-halftone",
        "label_ar": "بوب آرت هالتون",
        "prompt": "bold pop art halftone print, high-saturation primary accents, comic-book outlines, Ben-Day dots, punchy graphic contrast, playful poster composition",
        "palette": "cherry red, cobalt, sunny yellow",
    },
    {
        "id": "botanical-organic",
        "label_ar": "نباتي عضوي",
        "prompt": "botanical linocut and organic line art, flowing leaves and floral motifs, hand-carved texture, earthy muted tones, calm balanced symmetry",
        "palette": "forest green, ochre, linen",
    },
    {
        "id": "cinematic-noir",
        "label_ar": "سينمائي نوار",
        "prompt": "cinematic film noir lighting, dramatic chiaroscuro, deep blacks with a single colored key light, subtle film grain, anamorphic mood, high-drama composition",
        "palette": "midnight blue, amber, silver",
    },
    {
        "id": "embroidery-tactile",
        "label_ar": "ملمس تطريز",
        "prompt": "tactile embroidered patch aesthetic, visible satin stitches and thread sheen, raised felt backing, warm directional light, handmade textile craftsmanship",
        "palette": "burgundy, teal, natural cotton",
    },
    {
        "id": "chrome-futurism",
        "label_ar": "كروم مستقبلي",
        "prompt": "liquid chrome futuristic sculpture, iridescent holographic reflections, smooth sculptural curves, studio rainbow caustics, ultra-glossy Y2K visual language",
        "palette": "silver chrome, aurora pink, ice blue",
    },
    {
        "id": "arabic-geometric",
        "label_ar": "زخرفة هندسية عربية",
        "prompt": "contemporary Arabic geometric arabesque, precise tessellated star patterns, layered gold linework over deep tones, modern Islamic art meets print design, crisp symmetry",
        "palette": "emerald, antique gold, ink navy",
    },
    {
        "id": "risograph",
        "label_ar": "ريسوغراف فني",
        "prompt": "risograph print aesthetic, slightly misregistered soy-ink layers, coarse paper grain, limited 3-color palette, playful overlap textures, independent zine art",
        "palette": "fluorescent pink, royal blue, mint",
    },
    {
        "id": "monochrome-bold",
        "label_ar": "أبيض وأسود جريء",
        "prompt": "high-contrast monochrome woodcut print, strong black ink mass against clean white, sharp carved linework, graphic poster boldness, zero gray mush",
        "palette": "jet black, pure white",
    },
]

_COMPOSITIONS = [
    "centered hero composition with generous margins",
    "dynamic off-center asymmetric composition",
    "framed layout with decorative border elements",
    "diagonal flow with sweeping movement",
    "layered depth with foreground and background elements",
    "grid-based modular composition",
    "circular focal medallion arrangement",
    "editorial split with bold typographic hierarchy",
]

_LIGHTING = [
    "soft diffused daylight",
    "dramatic side lighting",
    "warm golden-hour glow",
    "cool studio rim lighting",
    "high-key bright illumination",
    "low-key moody illumination",
]


def list_styles() -> list[dict]:
    return [{"id": s["id"], "label_ar": s["label_ar"], "palette": s["palette"]} for s in STYLES]


def _pick_auto(count: int) -> list[dict]:
    with _lock:
        pool = [s for s in STYLES if s["id"] not in list(_recent)]
        chosen = _rng.sample(pool, min(count, len(pool)))
        for s in chosen:
            _recent.append(s["id"])
    return chosen


def compose_variations(
    base_prompt: str,
    count: int = 1,
    style_id: str = "auto",
    diversity: bool = True,
    seed: Optional[int] = None,
) -> list[dict]:
    """Return `count` genuinely distinct prompt specs."""
    count = max(1, min(4, int(count)))
    base = (base_prompt or "").strip()
    if style_id and style_id != "auto":
        found = next((s for s in STYLES if s["id"] == style_id), None)
        chosen = [found] * count if found else _pick_auto(count)
    elif diversity:
        chosen = _pick_auto(count)
    else:
        chosen = [_rng.choice(STYLES)] * count

    out = []
    for i, s in enumerate(chosen):
        comp = _rng.choice(_COMPOSITIONS) if (diversity or i == 0) else _COMPOSITIONS[0]
        light = _rng.choice(_LIGHTING) if diversity else _LIGHTING[0]
        prompt = (
            f"{base}. Art direction: {s['prompt']}. "
            f"Color palette: {s['palette']}. Lighting: {light}. Composition: {comp}. "
            "Single cohesive design, no watermark, no mockup frame, clean edges, print-ready."
        )
        out.append({
            "style_id": s["id"],
            "label_ar": s["label_ar"],
            "palette": s["palette"],
            "prompt": prompt,
            "seed": seed + i if seed is not None else _rng.randint(1, 999_999_999),
        })
    return out
