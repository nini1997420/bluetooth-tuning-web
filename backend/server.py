from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path

import uvicorn
import yaml
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

try:
    from .serial_manager import (
        SerialManager,
        SerialManagerError,
        SerialOpenError,
    )
except ImportError:
    from serial_manager import SerialManager, SerialManagerError, SerialOpenError


ROOT = Path(__file__).resolve().parent
CONFIG_PATH = ROOT / "config.yaml"


def load_config() -> dict:
    if not CONFIG_PATH.exists():
        return {}
    with CONFIG_PATH.open("r", encoding="utf-8") as handle:
        return yaml.safe_load(handle) or {}


config = load_config()
serial_config = config.get("serial", {})
serial_manager = SerialManager(
    read_size=int(serial_config.get("read_size", 512)),
    timeout=float(serial_config.get("timeout", 0.05)),
)
websocket_clients: set[WebSocket] = set()

app = FastAPI(title="Raspberry Pi Tuning Backend", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.get("cors", {}).get("allow_origins", ["*"]),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SerialOpenRequest(BaseModel):
    port: str = "auto"
    baudrate: int = Field(default=115200, ge=300, le=4_000_000)


async def broadcast(payload: dict) -> None:
    if not websocket_clients:
        return
    text = json.dumps(payload, ensure_ascii=False)
    dead = []
    for websocket in list(websocket_clients):
        try:
            await websocket.send_text(text)
        except Exception:
            dead.append(websocket)
    for websocket in dead:
        websocket_clients.discard(websocket)


async def on_serial_data(data: bytes) -> None:
    await broadcast({
        "type": "rx",
        "text": data.decode("utf-8", errors="replace"),
        "hex": data.hex(" ").upper(),
    })


@app.get("/api/health")
async def health() -> dict:
    return {
        "ok": True,
        "service": "raspberrypi-tuning-backend",
        "serial": serial_manager.status().as_dict(),
    }


@app.get("/api/serial/ports")
async def serial_ports() -> dict:
    return {"ports": serial_manager.list_ports()}


@app.post("/api/serial/open")
async def serial_open(request: SerialOpenRequest) -> dict:
    try:
        status = await serial_manager.open(request.port, request.baudrate, on_serial_data)
    except SerialManagerError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    await broadcast({"type": "serial_status", **status.as_dict()})
    return {"ok": True, "serial": status.as_dict()}


@app.post("/api/serial/close")
async def serial_close() -> dict:
    status = await serial_manager.close()
    await broadcast({"type": "serial_status", **status.as_dict()})
    return {"ok": True, "serial": status.as_dict()}


@app.get("/api/serial/status")
async def serial_status() -> dict:
    return {"serial": serial_manager.status().as_dict()}


@app.websocket("/ws/serial")
async def serial_websocket(websocket: WebSocket) -> None:
    await websocket.accept()
    websocket_clients.add(websocket)
    await websocket.send_json({
        "type": "serial_status",
        **serial_manager.status().as_dict(),
    })
    try:
        while True:
            message = await websocket.receive()
            if message.get("type") == "websocket.disconnect":
                break
            data = message.get("bytes")
            if data is None and message.get("text") is not None:
                text = message["text"]
                try:
                    payload = json.loads(text)
                except json.JSONDecodeError:
                    data = text.encode("utf-8")
                else:
                    if payload.get("type") == "tx":
                        data = str(payload.get("text", "")).encode("utf-8")
                    else:
                        data = text.encode("utf-8")
            if data is None:
                continue
            try:
                await serial_manager.write(bytes(data))
            except SerialOpenError as exc:
                await websocket.send_json({"type": "error", "message": str(exc)})
    except WebSocketDisconnect:
        pass
    finally:
        websocket_clients.discard(websocket)


@app.on_event("shutdown")
async def shutdown() -> None:
    await serial_manager.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Raspberry Pi tuning backend")
    parser.add_argument("--host", default=config.get("host", "0.0.0.0"))
    parser.add_argument("--port", type=int, default=int(config.get("port", 8080)))
    args = parser.parse_args()
    uvicorn.run(app, host=args.host, port=args.port)
