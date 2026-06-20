import { Plus, Send, Trash2 } from 'lucide-react';

export default function CustomButtonsPanel({ buttons, connected, onChange, onSend }) {
  const update = (index, patch) => {
    onChange(buttons.map((button, current) => current === index ? { ...button, ...patch } : button));
  };

  return (
    <section className="panel">
      <div className="panel-title">
        <div><Send size={18} /><h2>自定义按钮</h2></div>
        <button type="button" onClick={() => onChange([...buttons, { name: '新按钮', payload: '[pid,get]' }])}><Plus size={16} />新增</button>
      </div>
      <div className="custom-buttons">
        {buttons.map((button, index) => (
          <div className="custom-button-editor" key={`${index}-${button.name}`}>
            <label>名称<input value={button.name} onChange={(e) => update(index, { name: e.target.value })} /></label>
            <label>发送内容<input className="mono" value={button.payload} onChange={(e) => update(index, { payload: e.target.value })} /></label>
            <button type="button" className="primary" disabled={!connected || !button.payload.trim()} onClick={() => onSend(button.payload)}>
              <Send size={15} />{button.name || '发送'}
            </button>
            <button type="button" className="icon-button danger" aria-label="删除按钮" onClick={() => onChange(buttons.filter((_, current) => current !== index))}>
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
