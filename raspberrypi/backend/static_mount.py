from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles


def mount_frontend(app: FastAPI, backend_root: Path, configured_path: str) -> Path | None:
    frontend_dist = (backend_root / configured_path).resolve()
    if not frontend_dist.exists():
        return None
    app.mount("/", StaticFiles(directory=frontend_dist, html=True), name="frontend")
    return frontend_dist
