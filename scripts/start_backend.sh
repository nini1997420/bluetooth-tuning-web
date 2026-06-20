#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PYTHON="$PROJECT_DIR/.venv/bin/python"

if [[ ! -x "$PYTHON" ]]; then
  echo "Python environment not found: $PYTHON" >&2
  echo "Run scripts/install_raspberrypi.sh first." >&2
  exit 1
fi

cd "$PROJECT_DIR"
exec "$PYTHON" backend/server.py --host 0.0.0.0 --port 8080
