# 方括号协议

## 流式解析

串口和 WebSocket 数据可能分包或粘包。前端维护接收缓冲区，通过 `[` 和 `]` 提取完整数据包。

- 包外文本进入 RX 日志。
- 不完整包保留到下一次接收。
- 缓冲区超限时丢弃残包并记录 ERROR。
- 损坏包和非法 plot 包不会导致页面崩溃。

## 曲线

```text
[plot,100,95,5,230]
[p,100,95,5,230]
```

支持 1 到 10 个数值通道，对应 `CH1` 到 `CH10`。非数值字段会记录 ERROR 并忽略整个包。

## PID

```text
[pid,set,kp,1.20]
[pid,set,ki,0.03]
[pid,set,kd,0.15]
[pid,set,target,100]
[pid,start]
[pid,stop]
[pid,get]
```

## 急停

```text
[key,emergency,down]
```

## 自定义按钮

自定义按钮可发送任意文本协议包，例如：

```text
[mode,auto]
[mode,manual]
```

发送目标始终是当前已连接的 Web Serial 或 Raspberry Pi Backend WebSocket。
