import { Cable, Unplug } from 'lucide-react';

export default function ConnectionPanel({
  connectionType,
  onConnectionTypeChange,
  connected,
  status,
  onDisconnect,
}) {
  return (
    <section className="panel connection-panel">
      <div className="panel-title">
        <div><Cable size={18} /><h2>连接方式</h2></div>
        <span className={`status ${connected ? 'ok' : 'idle'}`}>{status}</span>
      </div>
      <div className="connection-grid">
        <label>
          当前方式
          <select value={connectionType} onChange={(event) => onConnectionTypeChange(event.target.value)} disabled={connected}>
            <option value="web-serial">Web Serial / USB-TTL</option>
            <option value="raspberrypi-backend">Raspberry Pi Backend</option>
          </select>
        </label>
        <div className="connection-summary">
          <span>模式</span>
          <b>{connectionType === 'web-serial' ? '电脑直连 USB-TTL' : '局域网连接树莓派'}</b>
        </div>
        <button type="button" className="danger" disabled={!connected} onClick={onDisconnect}>
          <Unplug size={16} />断开当前连接
        </button>
      </div>
    </section>
  );
}
