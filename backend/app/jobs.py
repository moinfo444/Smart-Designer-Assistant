"""Async job tracking via FastAPI BackgroundTasks (optional Celery/Redis worker)."""
from __future__ import annotations

import json
import secrets
import traceback
from typing import Any, Callable, Optional

from fastapi import BackgroundTasks, HTTPException

from .config import JOBS_DIR, REDIS_URL, USE_CELERY
from .db import Job, SessionLocal, utcnow

# Optional Celery wiring for heavy GPU/RIP workloads
celery_app = None
if USE_CELERY and REDIS_URL:
    try:
        from celery import Celery  # type: ignore

        celery_app = Celery("moinfo", broker=REDIS_URL, backend=REDIS_URL)
        celery_app.conf.task_serialize = "json"
    except ImportError:
        celery_app = None


def create_job(kind: str, owner_id: Optional[int] = None) -> str:
    job_id = secrets.token_urlsafe(12)
    db = SessionLocal()
    try:
        db.add(Job(id=job_id, owner_id=owner_id, kind=kind, status="queued", message="في قائمة الانتظار"))
        db.commit()
    finally:
        db.close()
    return job_id


def _update(job_id: str, **fields: Any) -> None:
    db = SessionLocal()
    try:
        job = db.get(Job, job_id)
        if job:
            for key, value in fields.items():
                setattr(job, key, value)
            job.updated_at = utcnow()
            db.commit()
    finally:
        db.close()


def set_progress(job_id: str, progress: float, message: str = "") -> None:
    _update(job_id, status="running", progress=max(0.0, min(1.0, progress)), message=message)


def get_job(job_id: str) -> dict:
    db = SessionLocal()
    try:
        job = db.get(Job, job_id)
        if not job:
            raise HTTPException(status_code=404, detail="المهمة غير موجودة")
        result = json.loads(job.result_json) if job.result_json else None
        return {
            "id": job.id,
            "kind": job.kind,
            "status": job.status,
            "progress": job.progress,
            "message": job.message,
            "result": result,
            "error": job.error,
        }
    finally:
        db.close()


def submit(background: BackgroundTasks, kind: str, fn: Callable[[str], dict], owner_id: Optional[int] = None) -> str:
    """Register a background task that reports progress via set_progress(job_id, ...)."""
    job_id = create_job(kind, owner_id)
    if celery_app is not None:
        # In Celery mode, enqueue on the shared broker instead of local BackgroundTasks.
        @celery_app.task(name=f"moinfo.{kind}")
        def _task(jid: str):
            return _execute(jid, fn)

        _task.delay(job_id)
    else:
        background.add_task(_execute, job_id, fn)
    return job_id


def _execute(job_id: str, fn: Callable[[str], dict]) -> None:
    try:
        set_progress(job_id, 0.05, "بدء المعالجة...")
        result = fn(job_id)
        _update(job_id, status="done", progress=1.0, message="اكتملت المعالجة ✓", result_json=json.dumps(result))
    except Exception as exc:  # pragma: no cover - defensive background boundary
        _update(job_id, status="failed", error=f"{type(exc).__name__}: {exc}")
        traceback.print_exc()


def result_file(job_id: str, filename: str) -> str:
    """Return an absolute path inside JOBS_DIR for a produced artifact."""
    path = (JOBS_DIR / f"{job_id}-{filename}").resolve()
    if JOBS_DIR.resolve() not in path.parents:
        raise ValueError("invalid artifact path")
    return str(path)
