# Windows 前端开发

## 环境

- Windows 10/11 64 位
- Node.js 22 或当前 LTS
- npm
- Chrome 或 Edge

## 启动

```powershell
cd frontend
npm install
npm run dev
```

打开：

```text
http://localhost:5173
```

## 生产构建

```powershell
cd frontend
npm run build
```

输出目录：

```text
frontend/dist
```

GitHub Pages 工作流只构建并部署 `frontend/dist`。

## 连接 Raspberry Pi

开发服务器运行在 `5173` 时，在 Raspberry Pi Backend 面板手动填写：

```text
http://192.168.1.30:8080
```

如果前端由 Raspberry Pi 后端托管，默认地址就是当前网页 origin。
