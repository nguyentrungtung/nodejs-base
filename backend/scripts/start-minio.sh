#!/usr/bin/env bash
# Start MinIO server (binary mode — used when Docker pull is not available)
# Data stored in ~/.minio-data/myapp. Runs in background; PID saved to /tmp/minio.pid
set -euo pipefail

DATA_DIR="${MINIO_DATA_DIR:-$HOME/.minio-data/myapp}"
MINIO_BIN=$(which minio 2>/dev/null || echo "")

if [ -z "$MINIO_BIN" ]; then
  echo "ERROR: minio binary not found. Install with: brew install minio/stable/minio"
  exit 1
fi

mkdir -p "$DATA_DIR"

if [ -f /tmp/minio.pid ] && kill -0 "$(cat /tmp/minio.pid)" 2>/dev/null; then
  echo "MinIO is already running (PID $(cat /tmp/minio.pid))"
  exit 0
fi

export MINIO_ROOT_USER="${MINIO_ROOT_USER:-minioadmin}"
export MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD:-minioadmin}"

echo "Starting MinIO at http://localhost:9000 (Console: http://localhost:9001) ..."
nohup "$MINIO_BIN" server "$DATA_DIR" --address ":9000" --console-address ":9001" \
  > /tmp/minio.log 2>&1 &
echo $! > /tmp/minio.pid
sleep 2

if kill -0 "$(cat /tmp/minio.pid)" 2>/dev/null; then
  echo "MinIO started (PID $(cat /tmp/minio.pid))"
  echo "Logs: /tmp/minio.log"
else
  echo "ERROR: MinIO failed to start. Check /tmp/minio.log"
  exit 1
fi
