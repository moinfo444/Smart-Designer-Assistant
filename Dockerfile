FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MOINFO_DATA_DIR=/app/data

WORKDIR /app

# System deps for Pillow/NumPy/ONNX (minimal for the base image)
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl ca-certificates libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend ./backend
COPY frontend ./frontend
COPY scripts/backup.sh ./scripts/backup.sh
RUN chmod +x ./scripts/backup.sh && mkdir -p /app/data/jobs

# Run as non-root user
RUN useradd --create-home --uid 10001 moinfo && chown -R moinfo:moinfo /app
USER moinfo

EXPOSE 8000
VOLUME ["/app/data"]
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8000/api/health || exit 1

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
