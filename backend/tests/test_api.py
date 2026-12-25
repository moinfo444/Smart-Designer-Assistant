"""Core API, auth, credits, designs, skills & security tests."""
from __future__ import annotations

from pathlib import Path

import io
from PIL import Image

from app import ai_proxy
from main import app

ROOT = Path(__file__).resolve().parents[2]


def png_bytes(color=(20, 40, 80, 255), size=(60, 60)) -> bytes:
    img = Image.new("RGBA", size, (255, 255, 255, 255))
    img.paste(color, (10, 10, size[0] - 10, size[1] - 10))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health_and_templates(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["templates_count"] == 93
    assert "openai" in body["providers"]

    t = client.get("/api/templates").json()["templates"]
    assert len(t) == 93
    methods = {x["method"].lower() for x in t}
    assert {"dtf", "uv dtf", "sublimation"}.issubset(methods)

    filtered = client.get("/api/templates", params={"method": "DTF"}).json()["templates"]
    assert filtered and all(x["method"].lower() == "dtf" for x in filtered)


def test_prompt_builder(client):
    tpl = client.get("/api/templates").json()["templates"][0]
    r = client.post("/api/prompt-builder", json={"template_id": tpl["id"], "text": "moinfo", "dpi": 600})
    assert r.status_code == 200
    assert "600 DPI" in r.json()["prompt"]
    assert client.post("/api/prompt-builder", json={"template_id": "nonexistent"}).status_code == 404


def test_auth_flow_and_protection(client, auth_headers):
    assert client.get("/api/designs").status_code == 401
    assert client.get("/api/auth/me", headers=auth_headers).status_code == 200
    assert client.get("/api/account", headers=auth_headers).json()["user"]["plan"] == "free"

    bad = client.post("/api/auth/login", json={"email": "designer@example.com", "password": "wrong"})
    assert bad.status_code == 401

    dup = client.post("/api/auth/register", json={
        "name": "Dup", "email": "designer@example.com", "password": "StrongPass123"
    })
    assert dup.status_code == 409

    upgrade = client.post("/api/account/plan", json={"plan": "pro"}, headers=auth_headers)
    assert upgrade.status_code == 200 and upgrade.json()["credits"] >= 500
    # restore free plan so later credits tests are predictable
    client.post("/api/account/plan", json={"plan": "free"}, headers=auth_headers)


def test_designs_favorites_skills(client, auth_headers):
    payload = {
        "remote_id": "t-1", "title": "My Shirt", "method": "DTF",
        "template_id": "t-1", "data_url": "data:image/png;base64,iVBORw0KGgo=",
    }
    r = client.post("/api/designs", json=payload, headers=auth_headers)
    assert r.status_code == 201
    assert client.post("/api/designs", json=payload, headers=auth_headers).status_code == 201  # upsert
    assert len(client.get("/api/designs", headers=auth_headers).json()["designs"]) == 1
    assert client.post("/api/designs/t-1/favorite", headers=auth_headers).json()["is_favorite"] is True
    assert len(client.get("/api/designs?favorites_only=true", headers=auth_headers).json()["designs"]) == 1
    assert client.delete("/api/designs/t-1", headers=auth_headers).status_code == 204

    assert client.post("/api/favorites/t-7", headers=auth_headers).json()["favorite"] is True
    assert "t-7" in client.get("/api/favorites", headers=auth_headers).json()["favorites"]
    client.post("/api/favorites/t-7?add=false", headers=auth_headers)
    assert "t-7" not in client.get("/api/favorites", headers=auth_headers).json()["favorites"]

    skill = {"name": "Rembg", "url": "https://github.com/danielgatis/rembg", "description": "background removal"}
    assert client.post("/api/skills", json=skill, headers=auth_headers).status_code == 201
    assert client.post("/api/skills", json=skill, headers=auth_headers).status_code == 201  # dedupe
    assert len(client.get("/api/skills", headers=auth_headers).json()["skills"]) == 1
    assert client.post("/api/skills", json={**skill, "url": "https://example.com"}, headers=auth_headers).status_code == 400


def test_generate_ai_proxy_uses_env_and_charges_credits(client, auth_headers, monkeypatch):
    called = {}

    async def fake_provider(provider, prompt, size, seed=None):
        called["provider"] = provider
        called["prompt"] = prompt
        called["seed"] = seed
        return png_bytes()

    monkeypatch.setattr(ai_proxy, "_call_provider", fake_provider)
    monkeypatch.setattr(ai_proxy.config, "OPENAI_API_KEY", "server-only-key")

    r = client.post("/api/generate-ai", json={
        "prompt": "blue DTF print", "provider": "openai", "template_id": "t-1"
    }, headers=auth_headers)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["provider"] == "openai"
    assert body["image_data"].startswith("data:image/png;base64,")
    assert body["credits_remaining"] < 30
    assert called["prompt"].startswith("blue DTF print. Art direction:")
    assert isinstance(called["seed"], int)

    # Missing server key falls back to free online provider, without charging credits
    called.clear()
    monkeypatch.setattr(ai_proxy.config, "OPENAI_API_KEY", "")
    before = client.get("/api/auth/me", headers=auth_headers).json()["credits"]
    r2 = client.post("/api/generate-ai", json={"prompt": "test", "provider": "openai"}, headers=auth_headers)
    assert r2.status_code == 200
    assert called["provider"] == "online-free"
    assert r2.json()["credits_remaining"] == before


def test_ai_style_diversity_and_variations(client, monkeypatch):
    styles = client.get("/api/ai/styles").json()["styles"]
    assert len(styles) >= 12
    assert {s["id"] for s in styles} >= {"editorial-photo", "neon-cyber", "flat-vector", "arabic-geometric"}

    seen_prompts, seen_seeds, seen_styles = [], [], []

    async def fake_provider(provider, prompt, size, seed=None):
        seen_prompts.append(prompt)
        seen_seeds.append(seed)
        return png_bytes()

    monkeypatch.setattr(ai_proxy, "_call_provider", fake_provider)
    r = client.post("/api/generate-ai", json={
        "prompt": "Arabic calligraphy t-shirt design", "variations": 3, "style": "auto"
    })
    assert r.status_code == 200, r.text
    body = r.json()
    assert len(body["variants"]) == 3
    assert body["image_data"] == body["variants"][0]["image_data"]
    assert len(set(seen_prompts)) == 3          # distinct art-direction prompts
    assert len(set(seen_seeds)) == 3            # distinct seeds (no repeated images)
    assert len({v["style_id"] for v in body["variants"]}) == 3
    seen_styles.extend(v["style_id"] for v in body["variants"])

    # Next auto batch must avoid immediately repeating the previous styles
    r2 = client.post("/api/generate-ai", json={"prompt": "mug design", "variations": 3, "style": "auto"})
    assert r2.status_code == 200
    next_styles = {v["style_id"] for v in r2.json()["variants"]}
    assert not (next_styles & set(seen_styles[-3:]))

    # Explicit style selection is respected
    r3 = client.post("/api/generate-ai", json={"prompt": "hoodie", "style": "isometric-3d", "variations": 2})
    assert all(v["style_id"] == "isometric-3d" for v in r3.json()["variants"])


def test_ai_rate_limit(client, monkeypatch):
    ai_proxy.ai_limiter._hits.clear()
    async def fake_provider(provider, prompt, size, seed=None):
        return png_bytes()
    monkeypatch.setattr(ai_proxy, "_call_provider", fake_provider)
    monkeypatch.setattr(ai_proxy.config, "AI_RATE_LIMIT_PER_MINUTE", 3)
    for _ in range(3):
        assert client.post("/api/generate-ai", json={"prompt": "hi there"}).status_code == 200
    assert client.post("/api/generate-ai", json={"prompt": "hi there"}).status_code == 429
    ai_proxy.ai_limiter._hits.clear()


def test_process_image(client):
    r = client.post(
        "/api/process-image",
        files={"file": ("design.png", png_bytes(), "image/png")},
        data={"effect": "bw", "spot_white": "true", "mirror": "true", "dpi": "300"},
    )
    assert r.status_code == 200
    assert r.headers["content-type"] == "image/png"
    out = Image.open(io.BytesIO(r.content))
    assert out.mode == "RGBA"


def test_production_jobs_and_graphics(client, auth_headers):
    caps = client.get("/api/production/capabilities").json()
    assert caps["spot_white"] is True
    assert "tshirt" in caps["mockups"]

    # Real VTracer SVG
    r = client.post("/api/production/submit", headers=auth_headers,
        files={"file": ("a.png", png_bytes((10, 20, 60, 255)), "image/png")},
        data={"operation": "vectorize"})
    assert r.status_code == 200
    job = client.get("/api/jobs/" + r.json()["job_id"]).json()
    assert job["status"] == "done", job
    svg = client.get(job["result"]["download_url"])
    assert svg.status_code == 200 and b"<svg" in svg.content

    # Real pyembroidery DST
    r = client.post("/api/production/submit", headers=auth_headers,
        files={"file": ("a.png", png_bytes((10, 20, 60, 255)), "image/png")},
        data={"operation": "embroidery", "fmt": "DST"})
    job = client.get("/api/jobs/" + r.json()["job_id"]).json()
    assert job["status"] == "done", job
    dst = client.get(job["result"]["download_url"])
    assert dst.status_code == 200 and len(dst.content) > 100

    # Real Spot White PDF + TIFF
    r = client.post("/api/production/submit", headers=auth_headers,
        files={"file": ("a.png", png_bytes((10, 20, 60, 255)), "image/png")},
        data={"operation": "spot-white", "width_mm": "100", "height_mm": "120", "dpi": "300", "choke_px": "2"})
    job = client.get("/api/jobs/" + r.json()["job_id"]).json()
    assert job["status"] == "done", job
    for f in job["result"]["files"]:
        resp = client.get(f["url"])
        assert resp.status_code == 200 and len(resp.content) > 100

    # Mockup
    r = client.post("/api/production/mockup",
        files={"file": ("a.png", png_bytes(), "image/png")},
        data={"kind": "hoodie"})
    assert r.status_code == 200 and r.headers["content-type"] == "image/png"
    assert client.post("/api/production/mockup",
        files={"file": ("a.png", png_bytes(), "image/png")},
        data={"kind": "unknown"}).status_code == 400

    # Missing optional engine reports an explicit failure instead of faking output
    r = client.post("/api/production/submit",
        files={"file": ("a.png", png_bytes(), "image/png")},
        data={"operation": "upscale"})
    job = client.get("/api/jobs/" + r.json()["job_id"]).json()
    assert job["status"] == "failed"
    assert "Real-ESRGAN" in job["error"]


def test_static_frontend_and_cache_headers(client):
    index = client.get("/")
    assert index.status_code == 200
    assert "moinfo" in index.text and 'src="js/app.js"' in index.text
    assert "no-cache" in index.headers.get("cache-control", "")

    for path, ctype in [
        ("/css/legacy.css", "text/css"),
        ("/css/theme.css", "text/css"),
        ("/css/adaptive.css", "text/css"),
        ("/css/workspace.css", "text/css"),
        ("/js/config.js", "javascript"),
        ("/js/adaptive.js", "javascript"),
        ("/js/app.js", "javascript"),
        ("/vendor/fabric.min.js", "javascript"),
        ("/assets/fonts/cairo-arabic-variable.woff2", "font/woff2"),
    ]:
        r = client.get(path)
        assert r.status_code == 200, path
        assert ctype in r.headers.get("content-type", ""), path
        assert "max-age=" in r.headers.get("cache-control", ""), path


def test_frontend_has_no_exposed_api_keys():
    html = (ROOT / "frontend" / "index.html").read_text(encoding="utf-8")
    legacy = (ROOT / "frontend" / "js" / "legacy-app.js").read_text(encoding="utf-8")
    assert "api.openai.com" not in html and "api.openai.com" not in legacy
    assert "api-inference.huggingface.co" not in legacy
    assert "moinfo_settings" in legacy
    assert 'id="setApiKey" value=""' in html or 'id="setApiKey"' in html
    assert 'href="css/legacy.css"' in html
    assert 'href="css/theme.css"' in html
    assert 'href="css/adaptive.css"' in html
    assert 'src="js/config.js"' in html
    assert 'src="js/adaptive.js"' in html
    assert 'src="js/app.js"' in html
    assert 'id="aiStyleSelect"' in html and 'id="aiVariationsCount"' in html
    assert 'id="aiVariantsStrip"' in html and 'id="deviceAutoBadge"' in html
