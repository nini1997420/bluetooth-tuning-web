import { FileText, Play, RefreshCw, Square } from 'lucide-react';

export default function ProcessPanel({
  enabled,
  status,
  logs,
  busy,
  error,
  onStart,
  onStop,
  onRestart,
  onRefresh,
  onLogs,
}) {
  return (
    <section className="panel process-panel">
      <div className="panel-title">
        <div><Play size={18} /><h2>视觉程序</h2></div>
        <span className={`status ${status.running ? 'ok' : 'idle'}`}>{enabled ? status.running ? `运行中 · PID ${status.pid}` : '已停止' : '仅树莓派后端模式可用'}</span>
      </div>
      <div className="button-row">
        <button type="button" className="primary" disabled={!enabled || busy || status.running} onClick={onStart}><Play size={16} />启动</button>
        <button type="button" disabled={!enabled || busy || !status.running} onClick={onStop}><Square size={16} />停止</button>
        <button type="button" disabled={!enabled || busy} onClick={onRestart}><RefreshCw size={16} />重启</button>
        <button type="button" disabled={!enabled || busy} onClick={onRefresh}>刷新状态</button>
        <button type="button" disabled={!enabled || busy} onClick={onLogs}><FileText size={16} />最近日志</button>
      </div>
      <dl className="process-meta">
        <dt>程序</dt><dd>{status.program_path || '-'}</dd>
        <dt>命令</dt><dd className="mono">{Array.isArray(status.command) ? status.command.join(' ') : '-'}</dd>
        <dt>启动时间</dt><dd>{status.started_at || '-'}</dd>
        <dt>退出码</dt><dd>{status.last_exit_code ?? '-'}</dd>
      </dl>
      {error && <div className="inline-error">{error}</div>}
      <div className="process-logs">
        {logs.length ? logs.map((entry, index) => (
          <div key={`${entry.timestamp}-${index}`}><time>{entry.timestamp}</time><b>{entry.level}</b><span>{entry.message}</span></div>
        )) : <div className="empty-state">点击“最近日志”读取后端日志</div>}
      </div>
    </section>
  );
}
