import { Send, Usb } from 'lucide-react';
import { useState } from 'react';

export default function WebSerialPanel({
  active,
  connected,
  settings,
  onSettingsChange,
  onConnect,
  onDisconnect,
  onSendRaw,
}) {
  const [raw, setRaw] = useState('[pid,get]');
  if (!active) return null;

  return (
    <section className="panel">
      <div className="panel-title">
        <div><Usb size={18} /><h2>Web Serial / USB-TTL</h2></div>
        <span className={`status ${connected ? 'ok' : 'idle'}`}>{connected ? '串口已打开' : '未连接'}</span>
      </div>
      <div className="form-grid serial-settings">
        <label>波特率<input type="number" value={settings.baudrate} onChange={(e) => onSettingsChange({ ...settings, baudrate: Number(e.target.value) })} /></label>
        <label>数据位<select value={settings.dataBits} onChange={(e) => onSettingsChange({ ...settings, dataBits: Number(e.target.value) })}><option value={8}>8</option><option value={7}>7</option></select></label>
        <label>停止位<select value={settings.stopBits} onChange={(e) => onSettingsChange({ ...settings, stopBits: Number(e.target.value) })}><option value={1}>1</option><option value={2}>2</option></select></label>
        <label>校验位<select value={settings.parity} onChange={(e) => onSettingsChange({ ...settings, parity: e.target.value })}><option value="none">none</option><option value="even">even</option><option value="odd">odd</option></select></label>
        <label>流控<select value={settings.flowControl} onChange={(e) => onSettingsChange({ ...settings, flowControl: e.target.value })}><option value="none">none</option><option value="hardware">hardware</option></select></label>
      </div>
      <div className="button-row">
        <button type="button" className="primary" disabled={connected} onClick={onConnect}><Usb size={16} />选择并打开串口</button>
        <button type="button" disabled={!connected} onClick={onDisconnect}>关闭串口</button>
      </div>
      <label className="raw-send">
        原始数据包
        <textarea value={raw} onChange={(e) => setRaw(e.target.value)} rows={3} />
      </label>
      <button type="button" disabled={!connected || !raw.trim()} onClick={() => onSendRaw(raw)}>
        <Send size={16} />发送原始数据
      </button>
    </section>
  );
}
