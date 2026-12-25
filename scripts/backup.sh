#!/bin/sh
# Daily database & generated jobs backup for moinfo AI Studio.
# Usage: MOINFO_DATA_DIR=/app/data BACKUP_DIR=/app/backups ./scripts/backup.sh
set -eu

DATA_DIR="${MOINFO_DATA_DIR:-./data}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

if [ -n "${DATABASE_URL:-}" ] && echo "$DATABASE_URL" | grep -q '^postgresql'; then
  # shellcheck disable=SC2086
  pg_dump "$DATABASE_URL" | gzip -9 > "$BACKUP_DIR/moinfo-pg-$STAMP.sql.gz"
  echo "PostgreSQL backup written: $BACKUP_DIR/moinfo-pg-$STAMP.sql.gz"
elif [ -f "$DATA_DIR/moinfo.db" ]; then
  OUT="$BACKUP_DIR/moinfo-sqlite-$STAMP.db.gz"
  if command -v sqlite3 >/dev/null 2>&1; then
    sqlite3 "$DATA_DIR/moinfo.db" ".backup '$BACKUP_DIR/.moinfo-snapshot.db'"
    gzip -9 -c "$BACKUP_DIR/.moinfo-snapshot.db" > "$OUT"
    rm -f "$BACKUP_DIR/.moinfo-snapshot.db"
  else
    cp "$DATA_DIR/moinfo.db" "$BACKUP_DIR/.moinfo-snapshot.db"
    gzip -9 -c "$BACKUP_DIR/.moinfo-snapshot.db" > "$OUT"
    rm -f "$BACKUP_DIR/.moinfo-snapshot.db"
  fi
  echo "SQLite backup written: $OUT"
else
  echo "No database file found at $DATA_DIR/moinfo.db" >&2
fi

# Rotate older backups
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'moinfo-*.gz' -mtime "+$RETENTION_DAYS" -delete
