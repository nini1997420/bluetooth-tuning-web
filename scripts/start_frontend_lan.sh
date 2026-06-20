#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if ! command -v npm >/dev/null 2>&1; then
  echo "npm is not installed. Run scripts/install_raspberrypi.sh first." >&2
  exit 1
fi

cd "$PROJECT_DIR"
exec npm run dev:lan -- --port 5173
