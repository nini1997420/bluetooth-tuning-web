#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "[1/5] Installing Raspberry Pi system packages..."
sudo apt-get update
sudo apt-get install -y \
  python3 python3-pip python3-venv python3-opencv \
  nodejs npm v4l-utils

echo "[2/5] Creating project Python environment..."
python3 -m venv --system-site-packages "$PROJECT_DIR/.venv"
"$PROJECT_DIR/.venv/bin/python" -m pip install --upgrade pip
"$PROJECT_DIR/.venv/bin/python" -m pip install -r "$PROJECT_DIR/backend/requirements.txt"

echo "[3/5] Installing frontend dependencies..."
cd "$PROJECT_DIR"
npm install

echo "[4/5] Building the static frontend..."
npm run build

echo "[5/5] Adding the current user to hardware groups..."
sudo usermod -aG dialout,video "$USER"

echo
echo "Installation complete."
echo "Log out and back in once so dialout/video group changes take effect."
echo "Then run: $PROJECT_DIR/scripts/start_backend.sh"
