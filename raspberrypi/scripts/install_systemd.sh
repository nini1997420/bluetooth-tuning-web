#!/usr/bin/env bash
set -euo pipefail

RASPBERRY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$RASPBERRY_DIR/backend"
SERVICE_USER="${SUDO_USER:-$USER}"
TEMPLATE="$RASPBERRY_DIR/systemd/tuning-backend.service"
TARGET="/etc/systemd/system/tuning-backend.service"

if [[ ! -x "$BACKEND_DIR/.venv/bin/python" ]]; then
  echo "Backend environment not found. Run install.sh first." >&2
  exit 1
fi

sed \
  -e "s|__BACKEND_DIR__|$BACKEND_DIR|g" \
  -e "s|__SERVICE_USER__|$SERVICE_USER|g" \
  "$TEMPLATE" | sudo tee "$TARGET" >/dev/null

sudo systemctl daemon-reload
sudo systemctl enable --now tuning-backend.service
sudo systemctl status tuning-backend.service --no-pager
