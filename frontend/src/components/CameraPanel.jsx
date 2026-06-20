import { Camera, RefreshCw, Square } from 'lucide-react';

export default function CameraPanel({
  enabled,
  active,
  status,
  streamUrl,
  mock,
  onMockChange,
  onStart,
  onStop,
  onLoad,
  onError,
}) {
  return (
    <section className="panel camera-panel">
      <div className="panel-title">
        <div><Camera size={18} /><h2>摄像头</h2></div>
        <span className={`status ${active ? 'ok' : 'idle'}`}>{enabled ? status : '仅树莓派后端模式可用'}</span>
      </div>
      <div className="button-row">
        <label className="checkbox"><input type="checkbox" checked={mock} disabled={!enabled} onChange={(e) => onMockChange(e.target.checked)} />Mock 画面</label>
        <button type="button" disabled={!enabled} onClick={onStart}><RefreshCw size={16} />{active ? '刷新画面' : '加载画面'}</button>
        <button type="button" disabled={!active} onClick={onStop}><Square size={16} />停止</button>
      </div>
      <div className="camera-viewport">
        {active && streamUrl ? (
          <img src={streamUrl} alt="Raspberry Pi MJPEG camera stream" onLoad={onLoad} onError={onError} />
        ) : (
          <div className="empty-state"><Camera size={40} /><span>尚未加载 MJPEG 画面</span></div>
        )}
      </div>
    </section>
  );
}
