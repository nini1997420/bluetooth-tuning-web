# Raspberry Pi 部署

## 安装

```bash
cd raspberrypi/scripts
chmod +x *.sh
./install.sh
```

安装内容：

- python3、python3-venv、python3-pip
- python3-opencv
- v4l-utils
- nodejs、npm
- `raspberrypi/backend/.venv`
- FastAPI 后端依赖
- 当前用户加入 `dialout` 和 `video` 组

安装后注销并重新登录。

## 构建前端

```bash
cd raspberrypi/scripts
./build_frontend.sh
```

前端输出到 `frontend/dist`，FastAPI 会自动托管这个目录。

## 启动

```bash
cd raspberrypi/scripts
./start_backend.sh
```

访问：

```text
http://树莓派IP:8080
```

查看 IP：

```bash
hostname -I
```

## systemd

```bash
cd raspberrypi/scripts
./install_systemd.sh
```

检查：

```bash
sudo systemctl status tuning-backend.service --no-pager
sudo journalctl -u tuning-backend.service -n 100 --no-pager
```

## 配置

编辑：

```text
raspberrypi/backend/config.yaml
```

### 串口

配置默认波特率和优先设备列表。

### 摄像头

默认 `/dev/video0`，支持 width、height、fps 和 jpeg_quality。

### 视觉程序

`process.working_dir` 指定工作目录，`process.command` 是唯一允许后端执行的固定命令。

## Mock 测试

串口选择：

```text
loop://
```

摄像头：

```text
http://树莓派IP:8080/camera/stream?mock=true
```

## 安全

- 仅在可信局域网使用。
- 不要将 8080 暴露到公网。
- 不要在仓库保存密码、Token 或 Wi-Fi 配置。
- 后端不提供网页终端，也不接受前端传入的任意命令。
