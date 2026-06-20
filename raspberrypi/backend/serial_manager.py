from __future__ import annotations

import asyncio
import glob
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

import serial
import serial.tools.list_ports


DEFAULT_PREFERRED_PORTS = (
    "/dev/ttyUSB0",
    "/dev/ttyUSB1",
    "/dev/ttyACM0",
    "/dev/ttyACM1",
    "/dev/serial0",
)


class SerialManagerError(RuntimeError):
    """Base error returned to API clients."""


class SerialPortNotFoundError(SerialManagerError):
    pass


class SerialPermissionError(SerialManagerError):
    pass


class SerialOpenError(SerialManagerError):
    pass


@dataclass(frozen=True)
class SerialStatus:
    open: bool
    port: str | None
    baudrate: int | None
    error: str | None

    def as_dict(self) -> dict:
        return {
            "open": self.open,
            "port": self.port,
            "baudrate": self.baudrate,
            "error": self.error,
        }


class SerialManager:
    def __init__(
        self,
        preferred_ports: list[str] | tuple[str, ...] | None = None,
        read_size: int = 512,
        timeout: float = 0.05,
    ) -> None:
        self.preferred_ports = tuple(preferred_ports or DEFAULT_PREFERRED_PORTS)
        self.read_size = read_size
        self.timeout = timeout
        self._serial: serial.Serial | None = None
        self._port: str | None = None
        self._baudrate: int | None = None
        self._last_error: str | None = None
        self._lock = threading.RLock()
        self._write_lock = asyncio.Lock()
        self._reader_task: asyncio.Task | None = None
        self._on_data: Callable[[bytes], asyncio.Future | asyncio.Task | object] | None = None

    def list_ports(self) -> list[dict]:
        detected = {
            item.device: {
                "device": item.device,
                "description": item.description or "",
                "hwid": item.hwid or "",
                "available": True,
            }
            for item in serial.tools.list_ports.comports()
        }
        candidates = list(self.preferred_ports)
        candidates.extend(glob.glob("/dev/ttyUSB*"))
        candidates.extend(glob.glob("/dev/ttyACM*"))
        candidates.extend(detected)

        result = []
        seen = set()
        for device in candidates:
            if device in seen:
                continue
            seen.add(device)
            info = detected.get(device)
            if info:
                result.append(info)
            else:
                result.append({
                    "device": device,
                    "description": "preferred Raspberry Pi serial port",
                    "hwid": "",
                    "available": Path(device).exists(),
                })
        return result

    def resolve_port(self, requested: str | None) -> str:
        if requested and requested != "auto":
            return requested
        ports = self.list_ports()
        available = [item["device"] for item in ports if item["available"]]
        if not available:
            raise SerialPortNotFoundError(
                "未发现串口。请连接 USB-TTL，或检查 /dev/ttyUSB*、/dev/ttyACM*、/dev/serial0。"
            )
        return available[0]

    async def open(self, port: str | None, baudrate: int, on_data: Callable) -> SerialStatus:
        await self.close()
        resolved = self.resolve_port(port)
        try:
            handle = await asyncio.to_thread(
                serial.serial_for_url,
                resolved,
                baudrate,
                timeout=self.timeout,
            )
        except PermissionError as exc:
            raise SerialPermissionError(
                f"没有权限打开 {resolved}。请把当前用户加入 dialout 组后重新登录。"
            ) from exc
        except serial.SerialException as exc:
            message = str(exc)
            lowered = message.lower()
            if "permission denied" in lowered:
                raise SerialPermissionError(
                    f"没有权限打开 {resolved}。请把当前用户加入 dialout 组后重新登录。"
                ) from exc
            if "no such file" in lowered or "could not open port" in lowered:
                raise SerialPortNotFoundError(f"串口不存在或已断开：{resolved}") from exc
            raise SerialOpenError(f"打开串口 {resolved} 失败：{message}") from exc
        except OSError as exc:
            if isinstance(exc, FileNotFoundError):
                raise SerialPortNotFoundError(f"串口不存在：{resolved}") from exc
            raise SerialOpenError(f"打开串口 {resolved} 失败：{exc}") from exc

        with self._lock:
            self._serial = handle
            self._port = resolved
            self._baudrate = baudrate
            self._last_error = None
            self._on_data = on_data
        self._reader_task = asyncio.create_task(self._reader_loop())
        return self.status()

    async def close(self) -> SerialStatus:
        task = self._reader_task
        self._reader_task = None
        if task and task is not asyncio.current_task():
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass

        with self._lock:
            handle = self._serial
            self._serial = None
            self._port = None
            self._baudrate = None
            self._on_data = None
        if handle:
            try:
                await asyncio.to_thread(handle.close)
            except Exception as exc:
                self._last_error = str(exc)
        return self.status()

    async def write(self, data: bytes) -> None:
        async with self._write_lock:
            with self._lock:
                handle = self._serial
            if not handle or not handle.is_open:
                raise SerialOpenError("串口尚未打开。")
            try:
                await asyncio.to_thread(handle.write, data)
                await asyncio.to_thread(handle.flush)
            except serial.SerialException as exc:
                self._last_error = str(exc)
                raise SerialOpenError(f"串口写入失败：{exc}") from exc

    def status(self) -> SerialStatus:
        with self._lock:
            handle = self._serial
            return SerialStatus(
                open=bool(handle and handle.is_open),
                port=self._port,
                baudrate=self._baudrate,
                error=self._last_error,
            )

    async def _reader_loop(self) -> None:
        while True:
            with self._lock:
                handle = self._serial
                callback = self._on_data
            if not handle or not handle.is_open:
                return
            try:
                data = await asyncio.to_thread(handle.read, self.read_size)
                if data and callback:
                    result = callback(data)
                    if asyncio.iscoroutine(result):
                        await result
                elif not data:
                    await asyncio.sleep(0.005)
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                self._last_error = f"串口读取失败：{exc}"
                await asyncio.sleep(0.25)
