# 树莓派一体化调试控制台

## 项目定位

本项目是“树莓派一体化调试控制台 + Web Serial 辅助调试网页”。

核心用途：

- PID 参数调节
- `[plot,...]` 实时曲线
- CSV 数据导出
- 自定义快捷按钮
- Windows 浏览器通过 Web Serial 直连 USB-TTL
- Raspberry Pi 统一管理串口、摄像头和视觉程序

## 架构

```text
电脑浏览器
├── Web Serial ──> USB-TTL / 单片机
└── HTTP + WebSocket ──> Raspberry Pi Backend
                         ├── 串口
                         ├── MJPEG 摄像头
                         └── 固定配置的视觉程序
```

前端只有两种连接方式：

1. `Web Serial`
2. `Raspberry Pi Backend`

## 目录

```text
.
├── frontend/                 React + Vite 前端
├── raspberrypi/
│   ├── backend/              FastAPI 后端
│   ├── scripts/              安装、构建、启动脚本
│   └── systemd/              开机自启服务
├── docs/                     专题文档
└── README.md
```

## Windows 电脑端开发

```powershell
cd frontend
npm install
npm run dev
```

浏览器访问：

```text
http://localhost:5173
```

## Web Serial

- 推荐桌面版 Chrome 或 Edge。
- Web Serial 需要 `localhost` 或 HTTPS。
- USB-TTL 插入电脑后，在网页选择 Web Serial。
- 默认波特率为 `115200`。
- 下位机可发送：

```text
[plot,100,95,5,230]
```

详细说明：[docs/web-serial.md](docs/web-serial.md)

## Raspberry Pi 部署

```bash
cd raspberrypi/scripts
chmod +x *.sh
./install.sh
./build_frontend.sh
./start_backend.sh
```

Windows 与 Raspberry Pi 位于同一局域网时访问：

```text
http://树莓派IP:8080
```

完整部署说明：[docs/raspberrypi-deploy.md](docs/raspberrypi-deploy.md)

## 串口权限排查

```bash
groups
sudo usermod -aG dialout $USER
ls -l /dev/ttyUSB* /dev/ttyACM* /dev/serial0
```

修改用户组后需要注销并重新登录。

## 摄像头排查

```bash
ls -l /dev/video*
v4l2-ctl --list-devices
sudo usermod -aG video $USER
```

没有真实摄像头时，可在网页启用 Mock 画面。

## 视觉程序配置

修改：

```text
raspberrypi/backend/config.yaml
```

重点配置：

```yaml
process:
  working_dir: /home/pi/vision_project
  command:
    - /home/pi/vision_project/.venv/bin/python
    - /home/pi/vision_project/main_check.py
```

前端不能传入 Shell 命令，后端只执行这里配置的固定命令。

## 常用协议

```text
[plot,100,95,5,230]
[p,100,95,5,230]
[pid,set,kp,1.20]
[pid,set,ki,0.03]
[pid,set,kd,0.15]
[pid,set,target,100]
[pid,start]
[pid,stop]
[pid,get]
[key,emergency,down]
```

详细说明：[docs/protocol.md](docs/protocol.md)

## 安全

- 后端默认监听 `0.0.0.0:8080`，只允许在可信局域网使用。
- 不要把 `8080` 端口映射或暴露到公网。
- 项目不提供网页终端。
- 前端不能执行任意命令。
- 后端只执行 `config.yaml` 中固定配置的视觉程序。
- 仓库中不得保存 Wi-Fi 密码、Token 或其他凭据。
