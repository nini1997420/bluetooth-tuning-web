#!/usr/bin/env bash
set -euo pipefail

RASPBERRY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$RASPBERRY_DIR/backend"

sudo apt-get update
sudo apt-get install -y \
  python3 \
  python3-pip \
  python3-venv \
  python3-opencv \
  v4l-utils \
  nodejs \
  npm

python3 -m venv --system-site-packages "$BACKEND_DIR/.venv"
"$BACKEND_DIR/.venv/bin/python" -m pip install --upgrade pip
"$BACKEND_DIR/.venv/bin/python" -m pip install -r "$BACKEND_DIR/requirements.txt"

sudo usermod -aG dialout,video "$USER"

echo "Raspberry Pi dependencies installed."
echo "Log out and back in so dialout/video group changes take effect."
echo "Next run: ./build_frontend.sh"
