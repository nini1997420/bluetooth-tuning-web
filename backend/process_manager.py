from __future__ import annotations

import os
import signal
import subprocess
import threading
from collections import deque
from datetime import datetime
from pathlib import Path
from typing import Sequence


class ProcessManagerError(RuntimeError):
    """Base error exposed by the process API."""


class ProcessPathError(ProcessManagerError):
    pass


class ProcessAlreadyRunningError(ProcessManagerError):
    pass


class ProcessNotRunningError(ProcessManagerError):
    pass


class ProcessManager:
    def __init__(
        self,
        project_root: Path,
        program_path: str,
        command: Sequence[str],
        max_log_lines: int = 1000,
    ) -> None:
        self.project_root = project_root.resolve()
        self.program_path = program_path
        self.command = [str(part) for part in command]
        self.logs: deque[dict] = deque(maxlen=max(100, max_log_lines))
        self._process: subprocess.Popen | None = None
        self._reader_thread: threading.Thread | None = None
        self._lock = threading.RLock()
        self._started_at: str | None = None
        self._last_exit_code: int | None = None

    @property
    def resolved_program_path(self) -> Path:
        path = Path(self.program_path)
        if not path.is_absolute():
            path = self.project_root / path
        return path.resolve()

    def _validate(self) -> None:
        program = self.resolved_program_path
        if not program.exists():
            raise ProcessPathError(
                f"视觉/控制程序不存在：{program}。请在 backend/config.yaml 中配置正确路径。"
            )
        if not program.is_file():
            raise ProcessPathError(f"视觉/控制程序路径不是文件：{program}")
        if not self.command:
            raise ProcessPathError("启动命令为空，请检查 backend/config.yaml。")

    def start(self) -> dict:
        with self._lock:
            self._refresh_exit_state()
            if self._process and self._process.poll() is None:
                raise ProcessAlreadyRunningError(
                    f"程序已运行（PID {self._process.pid}），不会重复启动。"
                )
            self._validate()
            creation_flags = 0
            popen_kwargs: dict = {}
            if os.name == "nt":
                creation_flags = subprocess.CREATE_NEW_PROCESS_GROUP
            else:
                popen_kwargs["start_new_session"] = True
            try:
                process = subprocess.Popen(
                    self.command,
                    cwd=str(self.project_root),
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    stdin=subprocess.DEVNULL,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    bufsize=1,
                    shell=False,
                    creationflags=creation_flags,
                    **popen_kwargs,
                )
            except FileNotFoundError as exc:
                raise ProcessPathError(f"启动命令不存在：{self.command[0]}") from exc
            except OSError as exc:
                raise ProcessManagerError(f"启动视觉/控制程序失败：{exc}") from exc

            self._process = process
            self._started_at = datetime.now().isoformat(timespec="seconds")
            self._last_exit_code = None
            self._append_log("SYSTEM", f"程序已启动，PID {process.pid}")
            self._reader_thread = threading.Thread(
                target=self._read_output,
                args=(process,),
                name="vision-process-log-reader",
                daemon=True,
            )
            self._reader_thread.start()
            return self.status()

    def stop(self, timeout: float = 5.0) -> dict:
        with self._lock:
            self._refresh_exit_state()
            process = self._process
            if not process or process.poll() is not None:
                raise ProcessNotRunningError("视觉/控制程序当前未运行。")
            self._append_log("SYSTEM", f"正在安全停止 PID {process.pid}")
            try:
                if os.name == "nt":
                    process.terminate()
                else:
                    os.killpg(os.getpgid(process.pid), signal.SIGTERM)
                process.wait(timeout=timeout)
            except subprocess.TimeoutExpired:
                self._append_log("WARN", f"PID {process.pid} 未在 {timeout:.1f} 秒内退出，执行强制终止")
                if os.name == "nt":
                    process.kill()
                else:
                    os.killpg(os.getpgid(process.pid), signal.SIGKILL)
                process.wait(timeout=2)
            except ProcessLookupError:
                pass
            except OSError as exc:
                raise ProcessManagerError(f"停止视觉/控制程序失败：{exc}") from exc
            finally:
                self._last_exit_code = process.poll()
                self._append_log("SYSTEM", f"程序已停止，退出码 {self._last_exit_code}")
            return self.status()

    def restart(self) -> dict:
        with self._lock:
            self._refresh_exit_state()
            if self._process and self._process.poll() is None:
                self.stop()
            return self.start()

    def status(self) -> dict:
        with self._lock:
            self._refresh_exit_state()
            process = self._process
            running = bool(process and process.poll() is None)
            return {
                "running": running,
                "pid": process.pid if running else None,
                "program_path": str(self.resolved_program_path),
                "command": self.command,
                "started_at": self._started_at if running else None,
                "last_exit_code": self._last_exit_code,
            }

    def recent_logs(self, lines: int = 100) -> dict:
        limit = max(1, min(int(lines), 1000))
        with self._lock:
            entries = list(self.logs)[-limit:]
        return {"lines": entries, "count": len(entries), "limit": limit}

    def _append_log(self, level: str, message: str) -> None:
        text = str(message).rstrip("\r\n")
        if not text:
            return
        self.logs.append({
            "timestamp": datetime.now().isoformat(timespec="seconds"),
            "level": level,
            "message": text,
        })

    def _read_output(self, process: subprocess.Popen) -> None:
        stream = process.stdout
        if stream:
            for line in iter(stream.readline, ""):
                self._append_log("OUTPUT", line)
            stream.close()
        with self._lock:
            code = process.poll()
            if code is None:
                code = process.wait()
            self._last_exit_code = code
            self._append_log("SYSTEM", f"程序进程已退出，退出码 {code}")

    def _refresh_exit_state(self) -> None:
        if self._process and self._process.poll() is not None:
            self._last_exit_code = self._process.returncode
