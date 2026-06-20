from __future__ import annotations

import time
from dataclasses import dataclass
from datetime import datetime
from typing import Iterator

try:
    import cv2
    import numpy as np
except ImportError:  # pragma: no cover - exercised on systems without camera extras
    cv2 = None
    np = None


class CameraUnavailableError(RuntimeError):
    """Raised when a camera stream cannot be prepared."""


@dataclass(frozen=True)
class CameraSettings:
    device: str = "/dev/video0"
    width: int = 640
    height: int = 480
    fps: int = 15
    jpeg_quality: int = 80


class CameraStream:
    def __init__(self, settings: CameraSettings) -> None:
        self.settings = settings

    def _require_opencv(self) -> None:
        if cv2 is None or np is None:
            raise CameraUnavailableError(
                "摄像头组件未安装。请安装 raspberrypi/backend/requirements.txt，"
                "或在 Raspberry Pi 上安装 python3-opencv。"
            )

    def _open_capture(self):
        self._require_opencv()
        device = self.settings.device
        source = int(device) if str(device).isdigit() else device
        capture = cv2.VideoCapture(source)
        if not capture.isOpened():
            capture.release()
            raise CameraUnavailableError(
                f"无法打开摄像头 {device}。请检查设备是否存在、是否被占用以及 video 组权限。"
            )
        capture.set(cv2.CAP_PROP_FRAME_WIDTH, self.settings.width)
        capture.set(cv2.CAP_PROP_FRAME_HEIGHT, self.settings.height)
        capture.set(cv2.CAP_PROP_FPS, self.settings.fps)
        return capture

    def _encode(self, frame) -> bytes:
        ok, encoded = cv2.imencode(
            ".jpg",
            frame,
            [int(cv2.IMWRITE_JPEG_QUALITY), self.settings.jpeg_quality],
        )
        if not ok:
            raise CameraUnavailableError("摄像头画面 JPEG 编码失败。")
        return encoded.tobytes()

    def _mock_frame(self):
        self._require_opencv()
        height = max(240, self.settings.height)
        width = max(320, self.settings.width)
        frame = np.zeros((height, width, 3), dtype=np.uint8)
        frame[:] = (20, 28, 38)
        cv2.rectangle(frame, (20, 20), (width - 20, height - 20), (65, 210, 235), 3)
        cv2.putText(
            frame,
            "Raspberry Pi Camera Mock",
            (40, max(80, height // 3)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.9,
            (235, 245, 250),
            2,
            cv2.LINE_AA,
        )
        cv2.putText(
            frame,
            datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            (40, max(130, height // 2)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.75,
            (120, 220, 255),
            2,
            cv2.LINE_AA,
        )
        cv2.putText(
            frame,
            "No physical camera required",
            (40, max(180, height * 2 // 3)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.65,
            (155, 170, 185),
            2,
            cv2.LINE_AA,
        )
        return frame

    def probe(self, mock: bool = False) -> dict:
        if mock:
            frame = self._mock_frame()
            self._encode(frame)
            return self.status_payload(True, mock=True)

        capture = self._open_capture()
        try:
            ok, frame = capture.read()
            if not ok or frame is None:
                raise CameraUnavailableError(
                    f"已打开 {self.settings.device}，但无法读取画面。摄像头可能被其他程序占用。"
                )
            self._encode(frame)
            return self.status_payload(True, mock=False)
        finally:
            capture.release()

    def create_mjpeg_stream(self, mock: bool = False) -> Iterator[bytes]:
        interval = 1 / max(1, self.settings.fps)
        if mock:
            first_jpeg = self._encode(self._mock_frame())

            def mock_generator() -> Iterator[bytes]:
                jpeg = first_jpeg
                while True:
                    yield self._multipart_frame(jpeg)
                    time.sleep(interval)
                    jpeg = self._encode(self._mock_frame())

            return mock_generator()

        capture = self._open_capture()
        ok, first_frame = capture.read()
        if not ok or first_frame is None:
            capture.release()
            raise CameraUnavailableError(
                f"已打开 {self.settings.device}，但无法读取首帧。摄像头可能被其他程序占用。"
            )
        first_jpeg = self._encode(first_frame)

        def camera_generator() -> Iterator[bytes]:
            jpeg = first_jpeg
            try:
                while True:
                    yield self._multipart_frame(jpeg)
                    started = time.monotonic()
                    ok, frame = capture.read()
                    if not ok or frame is None:
                        return
                    jpeg = self._encode(frame)
                    remaining = interval - (time.monotonic() - started)
                    if remaining > 0:
                        time.sleep(remaining)
            finally:
                capture.release()

        return camera_generator()

    def status_payload(self, available: bool, mock: bool = False, error: str | None = None) -> dict:
        return {
            "available": available,
            "streaming": False,
            "device": "mock" if mock else self.settings.device,
            "mock": mock,
            "width": self.settings.width,
            "height": self.settings.height,
            "fps": self.settings.fps,
            "error": error,
        }

    @staticmethod
    def _multipart_frame(jpeg: bytes) -> bytes:
        return (
            b"--frame\r\n"
            b"Content-Type: image/jpeg\r\n"
            b"Content-Length: "
            + str(len(jpeg)).encode("ascii")
            + b"\r\n\r\n"
            + jpeg
            + b"\r\n"
        )
