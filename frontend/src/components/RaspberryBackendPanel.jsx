import { Network, RefreshCw, Send } from 'lucide-react';
import { useState } from 'react';

export default function RaspberryBackendPanel({
  active,
  connected,
  baseUrl,
  onBaseUrlChange,
  ports,
  selectedPort,
  onSelectedPortChange,
  baudrate,
  onBaudrateChange,
  backendStatus,
  serialStatus,
  onCheck,
  onConnect,
  onDisconnect,
  onSendRaw,
}) {
  const [raw, setRaw] = useState('[pid,get]');
  if (!active) return null;

  return (
    <section className="panel">
      <div className="panel-title">
        <div><Network size={18} /><h2>Raspberry Pi Backend</h2></div>
        <span className={`status ${connected ? 'ok' : 'idle'}`}>{connected ? 'WebSocket 已连接' : backendStatus}</span>
      </div>
      <label>
        后端地址
        <input value={baseUrl} onChange={(e) => onBaseUrlChange(e.target.value)} placeholder="http://192.168.1.30:8080" />
      </label>
      <div className="form-grid backend-settings">
        <label>
          树莓派串口
          <select value={selectedPort} onChange={(e) => onSelectedPortChange(e.target.value)}>
            <option value="auto">自动选择</option>
            <option value="loop://">Mock loop://</option>
            {ports.map((port) => (
              <option key={port.device} value={port.device} disabled={!port.available}>
                {port.device}{port.available ? '' : '（不可用）'}
              </option>
            ))}
          </select>
        </label>
        <label>波特率<input type="number" value={baudrate} onChange={(e) => onBaudrateChange(Number(e.target.value))} /></label>
      </div>
      <div className="backend-summary">
        <span>后端：<b>{backendStatus}</b></span>
        <span>串口：<b>{serialStatus.open ? `${serialStatus.port} @ ${serialStatus.baudrate}` : serialStatus.error || '未打开'}</b></span>
      </div>
      <div className="button-row">
        <button type="button" onClick={onCheck}><RefreshCw size={16} />检查后端并枚举串口</button>
        <button type="button" className="primary" disabled={connected} onClick={onConnect}><Network size={16} />打开串口并连接</button>
        <button type="button" disabled={!connected} onClick={onDisconnect}>关闭后端串口</button>
      </div>
      <label className="raw-send">
        原始数据包
        <textarea value={raw} onChange={(e) => setRaw(e.target.value)} rows={3} />
      </label>
      <button type="button" disabled={!connected || !raw.trim()} onClick={() => onSendRaw(raw)}>
        <Send size={16} />通过 WebSocket 发送
      </button>
    </section>
  );
}
