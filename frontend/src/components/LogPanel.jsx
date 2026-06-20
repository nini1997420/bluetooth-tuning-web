import { Copy, Trash2 } from 'lucide-react';

const TYPES = ['TX', 'RX', 'ERROR', 'SYSTEM', 'WARN'];

export default function LogPanel({ logs, filters, onFiltersChange, onClear, onCopy }) {
  const visible = logs.filter((entry) => filters[entry.type] !== false);
  return (
    <section className="panel log-panel">
      <div className="panel-title">
        <div><h2>运行日志</h2><span className="subtle">{logs.length} 条</span></div>
        <div className="button-row">
          <button type="button" onClick={onCopy}><Copy size={16} />复制</button>
          <button type="button" onClick={onClear}><Trash2 size={16} />清空</button>
        </div>
      </div>
      <div className="log-filters">
        {TYPES.map((type) => <label className={`checkbox log-${type.toLowerCase()}`} key={type}><input type="checkbox" checked={filters[type] !== false} onChange={(e) => onFiltersChange({ ...filters, [type]: e.target.checked })} />{type}</label>)}
      </div>
      <div className="log-list">
        {visible.length ? visible.map((entry) => (
          <div className={`log-entry log-${entry.type.toLowerCase()}`} key={entry.id}>
            <time>{new Date(entry.timestamp).toLocaleTimeString()}</time>
            <b>{entry.type}</b>
            <span>{entry.message}</span>
          </div>
        )) : <div className="empty-state">暂无符合过滤条件的日志</div>}
      </div>
    </section>
  );
}
