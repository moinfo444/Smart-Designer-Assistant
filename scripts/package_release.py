"""Build a clean, GitHub-ready ZIP of moinfo AI Studio.

Excludes runtime artifacts (caches, data/, .env, databases, backups) so the
archive can be extracted and uploaded straight to a GitHub repository.
"""
from __future__ import annotations

import fnmatch
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT.parent / "moinfo-ai-studio-github-ready.zip"
ARCHIVE_NAME = "moinfo-ai-studio"

EXCLUDE_DIRS = {
    ".git", ".pytest_cache", "__pycache__", ".venv", "venv",
    "node_modules", "data", "backups", ".mypy_cache", ".ruff_cache",
}
EXCLUDE_PATTERNS = [
    ".env", "*.db", "*.sqlite3", "*.pyc", "*.pyo", ".DS_Store",
    "Thumbs.db", "*.zip", "*.log",
]
REQUIRED = [
    ".gitignore", ".env.example", "README_AR.md", "render.yaml",
    "Dockerfile", "docker-compose.yml",
    ".github/workflows/ci.yml", ".github/workflows/deploy.yml",
    ".github/workflows/pages.yml",
    "backend/main.py", "backend/requirements.txt", "backend/app/ai_styles.py",
    "frontend/index.html", "frontend/css/theme.css", "frontend/css/adaptive.css",
    "frontend/js/adaptive.js", "frontend/js/config.js", "frontend/js/app.js",
    "scripts/build_frontend.py",
]


def should_skip(path: Path, name: str) -> bool:
    if any(fnmatch.fnmatch(name, pat) for pat in EXCLUDE_PATTERNS):
        return True
    return False


def main() -> int:
    files: list[Path] = []
    for path in sorted(ROOT.rglob("*")):
        rel = path.relative_to(ROOT)
        if any(part in EXCLUDE_DIRS for part in rel.parts):
            continue
        if path.is_file() and not should_skip(path, path.name):
            files.append(path)

    with zipfile.ZipFile(OUT, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for path in files:
            rel = path.relative_to(ROOT).as_posix()
            zf.write(path, f"{ARCHIVE_NAME}/{rel}")

    with zipfile.ZipFile(OUT) as zf:
        bad = zf.testzip()
        names = set(zf.namelist())
        missing = [r for r in REQUIRED if f"{ARCHIVE_NAME}/{r}" not in names]
        secrets = [n for n in names if n.endswith("/.env") or n.endswith(".db") or "__pycache__" in n or ".pytest_cache" in n]
        if bad or missing or secrets:
            print(f"ERROR bad={bad} missing={missing} forbidden={secrets}")
            return 1

    print(f"created {OUT.name}: {OUT.stat().st_size:,} bytes, {len(files)} files")
    return 0


if __name__ == "__main__":
    sys.exit(main())
