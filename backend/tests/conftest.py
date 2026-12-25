"""Isolated test database & FastAPI client."""
from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BACKEND = ROOT / "backend"
for p in (str(ROOT), str(BACKEND)):
    if p not in sys.path:
        sys.path.insert(0, p)

_TEST_DATA_DIR = tempfile.mkdtemp(prefix="moinfo-test-")
os.environ["MOINFO_DATA_DIR"] = _TEST_DATA_DIR
os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DATA_DIR}/test.db"
os.environ["JWT_SECRET"] = "test-secret-only-with-at-least-32-bytes-length"
os.environ["POLLINATIONS_ENABLED"] = "true"

from fastapi.testclient import TestClient  # noqa: E402

from main import app  # noqa: E402


def pytest_sessionfinish(session, exitstatus):  # pragma: no cover
    import shutil
    shutil.rmtree(_TEST_DATA_DIR, ignore_errors=True)


import pytest  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def auth_headers(client):
    res = client.post("/api/auth/register", json={
        "name": "Test Designer",
        "email": "designer@example.com",
        "password": "StrongPass123",
    })
    assert res.status_code == 201, res.text
    return {"Authorization": "Bearer " + res.json()["access_token"]}
