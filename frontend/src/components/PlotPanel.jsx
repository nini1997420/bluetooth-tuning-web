import { Download, Pause, Play, Trash2 } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { exportPlotCsv } from '../utils/csv.js';

const COLORS = ['#22d3ee', '#a78bfa', '#fb7185', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#c084fc', '#f97316', '#a3e635'];
const CHANNELS = Array.from({ length: 10 }, (_, index) => `CH${index + 1}`);

export default function PlotPanel({
  rows,
  paused,
  onPausedChange,
  onClear,
  channelNames,
  onChannelNamesChange,
  channelVisible,
  onChannelVisibleChange,
  yAxisMode,
  onYAxisModeChange,
  yMin,
  yMax,
  onYRangeChange,
  onLog,
}) {
  const available = CHANNELS.filter((channel) => rows.some((row) => Number.isFinite(row[channel])));
  const displayed = available.filter((channel) => channelVisible[channel] !== false);
  const domain = yAxisMode === 'fixed' ? [Number(yMin), Number(yMax)] : ['auto', 'auto'];
  const stats = Object.fromEntries(available.map((channel) => {
    const values = rows.map((row) => row[channel]).filter(Number.isFinite);
    return [channel, {
      latest: values.at(-1),
      max: Math.max(...values),
      min: Math.min(...values),
      average: values.reduce((sum, value) => sum + value, 0) / values.length,
    }];
  }));

  const exportCsv = () => {
    const ok = exportPlotCsv(rows, channelNames, (message) => onLog('WARN', message));
    if (ok) onLog('SYSTEM', `已导出 ${rows.length} 行曲线数据`);
  };

  return (
    <section className="panel plot-panel">
      <div className="panel-title">
        <div><h2>实时曲线</h2><span className="subtle">{rows.length} 个数据点</span></div>
        <div className="button-row">
          <button type="button" onClick={() => onPausedChange(!paused)}>{paused ? <Play size={16} /> : <Pause size={16} />}{paused ? '继续' : '暂停'}</button>
          <button type="button" onClick={onClear}><Trash2 size={16} />清空</button>
          <button type="button" onClick={exportCsv}><Download size={16} />导出 CSV</button>
        </div>
      </div>
      <div className="plot-settings">
        <label>Y 轴<select value={yAxisMode} onChange={(e) => onYAxisModeChange(e.target.value)}><option value="auto">自动</option><option value="fixed">固定</option></select></label>
        <label>最小值<input type="number" disabled={yAxisMode !== 'fixed'} value={yMin} onChange={(e) => onYRangeChange(Number(e.target.value), yMax)} /></label>
        <label>最大值<input type="number" disabled={yAxisMode !== 'fixed'} value={yMax} onChange={(e) => onYRangeChange(yMin, Number(e.target.value))} /></label>
      </div>
      <div className="chart">
        {rows.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#263746" />
              <XAxis dataKey="sequence" />
              <YAxis domain={domain} />
              <Tooltip />
              <Legend />
              {displayed.map((channel, index) => (
                <Line key={channel} dataKey={channel} name={channelNames[channel] || channel} stroke={COLORS[index % COLORS.length]} dot={false} isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : <div className="empty-state">等待 [plot,...] 或 [p,...] 数据</div>}
      </div>
      <div className="channel-config">
        {CHANNELS.map((channel, index) => (
          <div className="channel-row" key={channel}>
            <span className="color-dot" style={{ background: COLORS[index] }} />
            <b>{channel}</b>
            <input value={channelNames[channel] || ''} placeholder={channel} onChange={(e) => onChannelNamesChange({ ...channelNames, [channel]: e.target.value })} />
            <label className="checkbox"><input type="checkbox" checked={channelVisible[channel] !== false} onChange={(e) => onChannelVisibleChange({ ...channelVisible, [channel]: e.target.checked })} />显示</label>
            <span>{stats[channel] ? `最新 ${stats[channel].latest.toFixed(2)} / 最大 ${stats[channel].max.toFixed(2)} / 最小 ${stats[channel].min.toFixed(2)} / 均值 ${stats[channel].average.toFixed(2)}` : '暂无数据'}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
