#!/usr/bin/env bash
set -euo pipefail

BACKEND_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../backend" && pwd)"
PYTHON="$BACKEND_DIR/.venv/bin/python"

if [[ ! -x "$PYTHON" ]]; then
  echo "Backend environment not found: $PYTHON" >&2
  echo "Run raspberrypi/scripts/install.sh first." >&2
  exit 1
fi

cd "$BACKEND_DIR"
exec "$PYTHON" server.py
