import { AlertTriangle, Play, Send, Square } from 'lucide-react';
import { useState } from 'react';

const DEFAULTS = { kp: '1.20', ki: '0.03', kd: '0.15', target: '100' };

export default function PidPanel({ connected, onSend }) {
  const [values, setValues] = useState(DEFAULTS);
  const [errors, setErrors] = useState({});

  const update = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  };

  const sendValue = (key) => {
    const value = Number(values[key]);
    if (!Number.isFinite(value)) {
      setErrors((current) => ({ ...current, [key]: '请输入有效数值' }));
      return;
    }
    onSend(`[pid,set,${key},${values[key].trim()}]`);
  };

  return (
    <section className="panel">
      <div className="panel-title"><div><Send size={18} /><h2>PID 调参</h2></div></div>
      <div className="pid-grid">
        {Object.keys(DEFAULTS).map((key) => (
          <div className="pid-field" key={key}>
            <label>{key.toUpperCase()}<input value={values[key]} onChange={(e) => update(key, e.target.value)} /></label>
            <button type="button" disabled={!connected} onClick={() => sendValue(key)}>发送</button>
            {errors[key] && <span className="field-error">{errors[key]}</span>}
          </div>
        ))}
      </div>
      <div className="button-row">
        <button type="button" className="primary" disabled={!connected} onClick={() => onSend('[pid,start]')}><Play size={16} />启动 PID</button>
        <button type="button" disabled={!connected} onClick={() => onSend('[pid,stop]')}><Square size={16} />停止 PID</button>
        <button type="button" disabled={!connected} onClick={() => onSend('[pid,get]')}><Send size={16} />获取参数</button>
        <button type="button" className="danger" disabled={!connected} onClick={() => onSend('[key,emergency,down]')}><AlertTriangle size={16} />急停</button>
      </div>
    </section>
  );
}
