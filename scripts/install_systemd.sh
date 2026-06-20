#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVICE_USER="${SUDO_USER:-$USER}"
VISION_SCRIPT="${VISION_SCRIPT:-$PROJECT_DIR/your_project/main_check.py}"
SYSTEMD_DIR="/etc/systemd/system"

if [[ ! -x "$PROJECT_DIR/.venv/bin/python" ]]; then
  echo "Missing $PROJECT_DIR/.venv/bin/python" >&2
  echo "Run scripts/install_raspberrypi.sh first." >&2
  exit 1
fi

render_service() {
  local source_file="$1"
  local target_file="$2"
  sed \
    -e "s|__PROJECT_DIR__|$PROJECT_DIR|g" \
    -e "s|__SERVICE_USER__|$SERVICE_USER|g" \
    -e "s|__VISION_SCRIPT__|$VISION_SCRIPT|g" \
    "$source_file" | sudo tee "$target_file" >/dev/null
}

render_service "$PROJECT_DIR/systemd/tuning-backend.service" "$SYSTEMD_DIR/tuning-backend.service"
render_service "$PROJECT_DIR/systemd/vision.service" "$SYSTEMD_DIR/vision.service"

sudo systemctl daemon-reload
sudo systemctl enable --now tuning-backend.service

echo "tuning-backend.service is enabled and running."
echo "vision.service was installed but NOT enabled."
echo "Use the web ProcessPanel for normal vision program control."
echo "If you intentionally want systemd to own the vision program instead, run:"
echo "  sudo systemctl enable --now vision.service"
