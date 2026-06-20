# Bluetooth Tuning Web

一个面向嵌入式调试、小车联调、PID 参数整定和蓝牙/串口通信测试的网页上位机。项目基于 **React + Vite** 开发，可部署到 **GitHub Pages**，也可以运行在 **Orange Pi 4 Pro** 上，配合触摸屏做成便携式手持 PID 调参终端。

在线访问：

```text
https://greyd0ve.github.io/bluetooth-tuning-web/
```

---

## 项目定位

本项目不是普通串口助手，而是面向控制类项目的调试工作台。它适合用于：

- 小车速度环、位置环 PID 调参
- 电机、舵机、云台、编码器等嵌入式设备联调
- BLE 蓝牙串口模块调试
- USB-TTL / CH340 / CP2102 / STM32 虚拟串口调试
- Orange Pi 4 Pro 触摸屏手持调参终端
- 实时曲线观察、参数组保存、调试日志查看

---

## 主要功能

### 桌面端三栏工作台

默认进入“工作台”视图，首屏同时显示：

- 顶部连接状态栏
- 左侧连接、桥接、预设和协议提示
- 中央实时曲线主区
- 底部结构化调试日志

适合桌面端和 Orange Pi 外接屏幕调试使用。

### 多种连接方式

支持以下通信方式：

- **BLE 蓝牙串口**
- **Web Serial / USB-TTL**
- **Orange Pi 本地桥**
- **环回测试模式**

其中 Orange Pi 本地桥通过 WebSocket 连接本机 Python 后端，再由 Python 打开串口或蓝牙设备，适合在 Falkon、非 Chromium 浏览器或 Kiosk 环境中使用。

### 实时曲线绘图

支持接收下位机发送的：

```text
[plot,数值1,数值2,数值3,...]
```

并实时绘制曲线。支持：

- 单图 / 分图显示
- 曲线暂停 / 继续
- 清空曲线
- 自动 Y 轴 / 固定 Y 轴
- 曲线名称自定义
- 通道显示 / 隐藏
- 最新值、最大值、最小值、平均值统计
- CSV 导出

默认通道名称为：

```text
CH1 target
CH2 current
CH3 error
CH4 pwm
```

通道名称、显示/隐藏、最大保留点数、自动/固定 Y 轴都可以在工作台中调整。非法 `[plot,...]` 数据包不会导致页面崩溃，会进入 ERROR 日志并累计异常包数量。

### 调试日志

底部日志区按类型区分：

- `TX`：网页发送到设备的数据
- `RX`：设备或桥接服务返回的数据
- `ERROR`：发送失败、解析失败、非法数据包
- `SYSTEM`：连接、断开、导入导出、记录保存等状态变化
- `WARN`：浏览器不支持、未连接发送、缓存溢出等警告

日志支持清空、复制、按类型过滤和暂停自动滚动。日志和曲线数据都有数量限制，适合长时间观察 PID 曲线。

### 推荐环境与排查

- 推荐浏览器：桌面版 Chrome / Edge。Web Serial 和 Web Bluetooth 需要 Chromium 系浏览器支持。
- 推荐分辨率：1920×1080、1600×900、1366×768。
- GitHub Pages：保持静态前端部署即可，不需要后端；部署后 Web Serial / Web Bluetooth 仍受浏览器安全策略影响。
- Orange Pi Bridge：先启动 `orangepi/serial_bridge.py`，再在页面选择 Orange Pi Bridge，并确认地址类似 `ws://127.0.0.1:8765/ws`。
- Loopback：仅用于页面模拟测试，不代表真实硬件已连接。
- 常见问题：没有串口弹窗时检查浏览器兼容性和 HTTPS/localhost 环境；Bridge 连接失败时检查 Python 服务、串口权限和 WebSocket 地址。

### 工具页功能

工具页保留完整高级功能：

- 完整串口收发
- 曲线完整版
- 显示屏协议测试
- 自定义按键
- 自定义滑杆
- 记录回放
- 外观说明

### 自定义按键数据包

在 **工具 → 按键** 中，每个按键都可以配置自定义数据包。

例如填写：

```text
[pid,start]
```

点击该按键后会直接发送：

```text
[pid,start]
```

如果自定义数据包为空，则保留原来的默认按键协议：

```text
[key,按键名称,down]
[key,按键名称,up]
```

---

## 通信协议

项目默认使用文本方括号协议：

```text
[命令,参数1,参数2,...]
```

常用数据包示例：

```text
[slider,Kp,1.20]
[slider,Ki,0.03]
[slider,Kd,0.15]
[slider,target,100]
[joystick,0,100,0,0]
[key,emergency,down]
[plot,100,95,5,230]
[display,10,20,Hello,26]
[plot-clear]
[display-clear]
```

建议单片机端通过 `[` 和 `]` 识别完整包，再用 `,` 分割字段，可使用 `strtok`、`strcmp`、`atoi`、`atof` 等函数解析。

下位机返回曲线数据示例：

```c
printf("[plot,%d,%d,%d,%d]\r\n", target_speed, current_speed, error, pwm_output);
```

---

## 推荐下位机协议设计

PID 调参建议使用如下命令：

```text
[pid,set,kp,1.20]
[pid,set,ki,0.03]
[pid,set,kd,0.15]
[pid,set,target,100]
[pid,start]
[pid,stop]
[pid,get]
```

下位机可以返回：

```text
[pid,val,kp,1.20,ki,0.03,kd,0.15,target,100]
[status,ok]
[plot,100,95,5,230]
```

---

## Raspberry Pi Backend（第一阶段）

第一阶段新增了独立的 FastAPI 串口桥，原有 BLE、Web Serial、Orange Pi Bridge、Loopback 和 GitHub Pages 静态部署不受影响。

后端接口：

```text
GET  /api/health
GET  /api/serial/ports
POST /api/serial/open
POST /api/serial/close
GET  /api/serial/status
WS   /ws/serial
```

在 Raspberry Pi 安装并启动：

```bash
cd bluetooth-tuning-web
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
python3 backend/server.py --host 0.0.0.0 --port 8080
```

网页选择 `Raspberry Pi Backend`，填写：

```text
http://树莓派IP:8080
```

点击“检测并枚举串口”后选择设备，再点击“连接”。默认波特率为 `115200`。自动选择会优先检查：

```text
/dev/ttyUSB0
/dev/ttyUSB1
/dev/ttyACM0
/dev/ttyACM1
/dev/serial0
```

没有真实串口时，可以选择 `Mock loop://`。发送 `[plot,100,95,5,230]` 后会由 pyserial 环回并进入现有实时曲线，用于验证 WebSocket、协议解析、日志和 CSV 链路。

若提示权限不足：

```bash
sudo usermod -aG dialout $USER
```

执行后需要注销并重新登录。后端监听 `0.0.0.0` 仅用于可信局域网调试，不要把 8080 端口暴露到公网。GitHub Pages 的 HTTPS 页面可能被浏览器禁止访问局域网 HTTP/WS 后端，此模式建议使用 Raspberry Pi 局域网提供的 HTTP 前端。

---

## Raspberry Pi 摄像头（第二阶段）

后端新增：

```text
GET /api/camera/status
GET /camera/stream
```

网页工作台新增 `CameraPanel`，可以加载、刷新和停止 MJPEG 画面，并显示摄像头在线或错误状态。默认摄像头为：

```text
/dev/video0
```

摄像头参数可在 `backend/config.yaml` 调整：

```yaml
camera:
  device: /dev/video0
  width: 640
  height: 480
  fps: 15
  jpeg_quality: 80
```

树莓派上建议先检查：

```bash
ls -l /dev/video*
v4l2-ctl --list-devices
```

如果没有 `v4l2-ctl`：

```bash
sudo apt install v4l-utils
```

如果提示权限不足：

```bash
sudo usermod -aG video $USER
```

执行后注销并重新登录。如果 OpenCV 安装失败，可以优先使用系统包：

```bash
sudo apt install python3-opencv
```

没有真实摄像头时，在网页 Raspberry Pi Backend 设置中勾选“摄像头 Mock”，或直接访问：

```text
http://树莓派IP:8080/camera/stream?mock=true
```

Mock 模式会生成带时间戳的 MJPEG 测试画面，用于验证后端、局域网和 CameraPanel，不需要 `/dev/video0`。

---

## 视觉 / 控制程序管理（第三阶段）

后端新增固定配置程序的管理接口：

```text
POST /api/process/start
POST /api/process/stop
POST /api/process/restart
GET  /api/process/status
GET  /api/process/logs?lines=100
```

默认配置位于 `backend/config.yaml`：

```yaml
process:
  program_path: your_project/main_check.py
  command:
    - python3
    - your_project/main_check.py
  max_log_lines: 1000
```

请把路径和命令改成 Raspberry Pi 上的真实项目位置。例如：

```yaml
process:
  program_path: vision/main_check.py
  command:
    - python3
    - vision/main_check.py
```

网页工作台新增 ProcessPanel，支持启动、停止、重启、刷新状态和读取最近 100 行日志。

- 路径不存在时返回明确错误
- 已运行时拒绝重复启动
- 停止时先发送安全终止信号，超时后才强制结束
- 后端退出时会停止由本后端启动的程序
- 启动命令只来自 `backend/config.yaml`，网页不能提交任意系统命令
- 未启用网页终端

如果启动失败，请检查：

```bash
cd bluetooth-tuning-web
python3 your_project/main_check.py
```

确认 Python 环境、相对路径、摄像头/串口权限和程序自身依赖均正常。

---

## Raspberry Pi 一体化部署（第四阶段）

生产模式由 FastAPI 在同一个 `8080` 端口提供：

```text
http://树莓派IP:8080/
├── React 静态前端
├── /api/*
├── /ws/serial
└── /camera/stream
```

后端只会在 `dist/` 已存在时托管静态前端。GitHub Pages 部署能力仍保留，不依赖 Raspberry Pi 后端。

### 一键安装

在 Raspberry Pi 中进入项目目录：

```bash
chmod +x scripts/*.sh
./scripts/install_raspberrypi.sh
```

脚本会：

1. 安装 Python、venv、OpenCV、Node.js、npm 和 v4l-utils。
2. 在项目目录创建 `.venv`。
3. 安装后端与前端依赖。
4. 执行 `npm run build`。
5. 将当前用户加入 `dialout` 和 `video` 组。

安装后请注销并重新登录一次。

### 手动安装 Node.js / npm

如果不使用安装脚本：

```bash
sudo apt update
sudo apt install nodejs npm
node --version
npm --version
```

如果 Raspberry Pi 系统仓库中的 Node.js 版本过旧，可改用 NodeSource 官方仓库，但不要从不明脚本来源安装。

### 启动后端和一体化网页

```bash
./scripts/start_backend.sh
```

Windows 电脑与 Raspberry Pi 连接同一局域网，然后浏览器访问：

```text
http://树莓派IP:8080
```

查看 Raspberry Pi IP：

```bash
hostname -I
```

### 前端开发模式

开发时可单独运行 Vite：

```bash
./scripts/start_frontend_lan.sh
```

访问：

```text
http://树莓派IP:5173
```

此时需要在网页中手动填写后端地址 `http://树莓派IP:8080`。

### 串口权限排查

```bash
ls -l /dev/ttyUSB* /dev/ttyACM* /dev/serial0
groups
sudo usermod -aG dialout $USER
```

修改用户组后必须注销并重新登录。还应检查串口是否被其他程序占用：

```bash
sudo lsof /dev/ttyUSB0
```

### 摄像头排查

```bash
ls -l /dev/video*
v4l2-ctl --list-devices
groups
sudo usermod -aG video $USER
```

如果摄像头被占用：

```bash
sudo lsof /dev/video0
```

没有硬件时可在网页启用 Camera Mock。

### 程序启动失败排查

先检查 `backend/config.yaml` 中的 `process.program_path` 和 `process.command`。然后在项目目录直接运行同一命令：

```bash
python3 your_project/main_check.py
```

重点检查：

- 文件路径和大小写是否正确
- Python 依赖是否安装
- 程序是否依赖特定工作目录
- 串口、GPIO、摄像头权限
- 是否已有另一个实例占用硬件

### systemd 开机自启

安装服务：

```bash
chmod +x scripts/install_systemd.sh
./scripts/install_systemd.sh
```

检查：

```bash
sudo systemctl status tuning-backend.service --no-pager
sudo journalctl -u tuning-backend.service -n 100 --no-pager
```

脚本默认只启用 `tuning-backend.service`。`vision.service` 会安装但不会自动启用，避免与网页 ProcessPanel 重复启动同一个程序。

如果明确希望 systemd 独立管理视觉程序，可在安装前指定脚本：

```bash
VISION_SCRIPT=/home/pi/bluetooth-tuning-web/your_project/main_check.py \
  ./scripts/install_systemd.sh
sudo systemctl enable --now vision.service
```

使用 `vision.service` 后，不要再用网页 ProcessPanel 启动同一个程序。

### 局域网安全

- 后端监听 `0.0.0.0:8080`，只应在可信局域网中使用。
- 不要在路由器上将 8080 端口映射到公网。
- 不要通过公网直接暴露串口、摄像头和程序控制接口。
- 项目没有硬编码密码、Token 或 Wi-Fi 信息。
- 网页终端仍未启用。

---

## 本地开发

### 环境要求

- Node.js
- npm
- Chrome / Edge / Chromium 系浏览器

### 安装依赖

```bash
npm install
```

### 启动开发服务器

```bash
npm run dev
```

浏览器打开：

```text
http://localhost:5173/
```

### 局域网调试

```bash
npm run dev:lan
```

### 构建静态网站

```bash
npm run build
```

构建结果在：

```text
dist/
```

### 本地预览构建结果

```bash
npm run preview
```

---

## GitHub Pages 部署

项目已经适配 GitHub Pages。常规流程：

```bash
git add .
git commit -m "update"
git push
```

然后在 GitHub 仓库中检查：

```text
Actions
Settings -> Pages
```

如果使用 GitHub Actions 自动部署，请确保 Pages 来源设置正确。

---

## Windows 上传 Orange Pi 离线部署包

如果 Orange Pi 无法访问 GitHub，可以在 Windows 上构建后传输到 Orange Pi。

### Windows 构建

```powershell
npm install
npm run build -- --base=./
Compress-Archive -Path .\dist\* -DestinationPath .\dist-orange-pi.zip -Force
scp .\dist-orange-pi.zip orangepi@你的OrangePi_IP:/home/orangepi/
```

### Orange Pi 解压

```bash
mkdir -p ~/pid-web
rm -rf ~/pid-web/*
unzip -o ~/dist-orange-pi.zip -d ~/pid-web
```

如果没有 `unzip`：

```bash
python3 -m zipfile -e ~/dist-orange-pi.zip ~/pid-web
```

---

## Orange Pi 本地网页服务

创建 systemd 服务：

```bash
sudo tee /etc/systemd/system/pid-web.service > /dev/null <<'EOF'
[Unit]
Description=PID tuning web static server
After=network.target

[Service]
Type=simple
User=orangepi
WorkingDirectory=/home/orangepi/pid-web
ExecStart=/usr/bin/python3 -m http.server 8080 --bind 127.0.0.1
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
EOF
```

启用：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now pid-web.service
```

检查：

```bash
sudo systemctl status pid-web.service --no-pager
curl -I http://127.0.0.1:8080
```

浏览器打开：

```text
http://127.0.0.1:8080
```

---

## Orange Pi 开机自动打开调参界面

创建启动脚本：

```bash
mkdir -p ~/bin
tee ~/bin/start-pid-kiosk.sh > /dev/null <<'EOF'
#!/bin/bash

export DISPLAY=:0
export XAUTHORITY=/home/orangepi/.Xauthority

URL="http://127.0.0.1:8080"

sleep 8

for i in $(seq 1 30); do
    if curl -s "$URL" > /dev/null; then
        break
    fi
    sleep 1
done

pkill -f "falkon" || true
falkon "$URL" &

sleep 6

xdotool search --onlyvisible --class falkon windowactivate key F11 || true
EOF
chmod +x ~/bin/start-pid-kiosk.sh
```

创建 XFCE 自启动项：

```bash
mkdir -p ~/.config/autostart
tee ~/.config/autostart/pid-web-kiosk.desktop > /dev/null <<'EOF'
[Desktop Entry]
Type=Application
Name=PID Web Kiosk
Comment=Open PID tuning web page on startup
Exec=/home/orangepi/bin/start-pid-kiosk.sh
Terminal=false
X-GNOME-Autostart-enabled=true
EOF
```

重启后即可自动进入全屏调参界面。

---

## Orange Pi 本地串口桥

如果浏览器不支持 Web Serial，推荐使用本地桥：

```text
网页
  ↓ WebSocket
Python 串口桥
  ↓ pyserial
USB-TTL / 单片机
```

安装依赖：

```bash
sudo apt install python3-serial python3-websockets -y
sudo usermod -aG dialout $USER
```

启动串口桥：

```bash
python3 orangepi/serial_bridge.py --port auto --baud 115200
```

网页中选择：

```text
连接方式：Orange Pi 本地桥
WebSocket：ws://127.0.0.1:8765/ws
```

---

## BLE 蓝牙模块说明

如果使用 BLE 蓝牙串口模块，推荐架构是：

```text
Falkon / 浏览器网页
  ↓ WebSocket
Orange Pi Python BLE 桥
  ↓ BlueZ / bleak
BLE 蓝牙串口模块
  ↓ UART
单片机
```

这样不依赖浏览器 Web Bluetooth，适合 Orange Pi 手持终端。

注意：不同 BLE 模块的 Service UUID / Characteristic UUID 可能不同，需要根据模块实际信息配置。

常见 BLE UART UUID：

```text
Nordic UART Service:
write:  6e400002-b5a3-f393-e0a9-e50e24dcca9e
notify: 6e400003-b5a3-f393-e0a9-e50e24dcca9e

FFE0 / FFE1:
write/notify: 0000ffe1-0000-1000-8000-00805f9b34fb
```

---

## 项目结构

```text
.
├── index.html
├── package.json
├── vite.config.js
├── start.bat
├── src/
│   ├── main.jsx
│   ├── styles.css
│   └── utils/
│       ├── protocol.js
│       ├── csv.js
│       └── storage.js
├── public/
│   └── .nojekyll
└── orangepi/
    ├── serial_bridge.py
    ├── requirements.txt
    └── run-kiosk.sh
```

---

## 不建议提交的文件

建议 `.gitignore` 中包含：

```gitignore
node_modules/
dist/
.DS_Store
*.log
.env
.env.local
```

如果已经误提交过，可以执行：

```bash
git rm -r --cached node_modules
git rm -r --cached dist
git add .gitignore
git commit -m "remove generated files"
```

---

## 常用快捷键

| 快捷键 | 功能 |
|---|---|
| 空格 | 急停 |
| W / A / S / D | 摇杆控制 |
| P | 暂停 / 继续绘图 |
| R | 清空曲线 |
| F | 浏览器全屏 |
| C | 连接 / 断开 |

---

## 安全建议

调试小车、电机、云台等设备时建议：

- 保留物理急停开关
- 下位机端加入通信超时保护
- 参数范围做限幅
- 第一次调参时架空轮子或断开负载
- 不要让电机控制完全依赖网页端安全逻辑

推荐下位机策略：

```text
300 ms ~ 500 ms 未收到控制包，自动停车或关闭输出。
```

---

## 当前版本重点

当前版本包含：

- 桌面三栏工作台
- Orange Pi 本地部署支持
- Falkon 全屏 Kiosk 使用方式
- Web Serial / BLE / 本地桥连接方式
- PID 未发送状态提示
- 曲线名称编辑优化
- 自定义按键数据包发送

---

## License

本项目当前未指定开源许可证。如需公开开源，建议后续补充 `LICENSE` 文件，例如 MIT License。
