import { useState } from 'react';
import { Plus, Trash2, MessageCircle } from 'lucide-react';
import { WidgetConfig } from '../../types';

interface Props {
  config: WidgetConfig;
  onChange: (updated: Partial<WidgetConfig>) => void;
}

const WELCOME_MODES = [
  { value: 'auto', label: 'Tự động hiển thị' },
  { value: 'manual', label: 'Hiển thị thủ công' },
  { value: 'delay', label: 'Hiển thị sau một thời gian' },
  { value: 'scroll', label: 'Hiển thị khi cuộn trang' },
];

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${checked ? 'bg-blue-600' : 'bg-slate-300'}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}

export default function ChannelsBehaviorTab({ config, onChange }: Props) {
  const [autoOpen, setAutoOpen] = useState(false);
  const [welcomeMode, setWelcomeMode] = useState('auto');
  const [soundNotif, setSoundNotif] = useState(true);
  const [delayType, setDelayType] = useState<'immediate' | 'delayed'>('immediate');
  const [delaySeconds, setDelaySeconds] = useState('5');
  const [reappear, setReappear] = useState(false);
  const [label1, setLabel1] = useState('');
  const [label2, setLabel2] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>(config.suggested_questions);

  function addSuggestion() {
    const updated = [...suggestions, ''];
    setSuggestions(updated);
    onChange({ suggested_questions: updated });
  }

  function updateSuggestion(i: number, val: string) {
    const updated = suggestions.map((s, idx) => (idx === i ? val : s));
    setSuggestions(updated);
    onChange({ suggested_questions: updated });
  }

  function removeSuggestion(i: number) {
    const updated = suggestions.filter((_, idx) => idx !== i);
    setSuggestions(updated);
    onChange({ suggested_questions: updated });
  }

  return (
    <div className="space-y-7">
      {/* Auto open */}
      <section className="flex items-center justify-between py-1">
        <div>
          <p className="text-sm font-medium text-slate-700">Tự động mở cửa sổ chat</p>
          <p className="text-xs text-slate-400 mt-0.5">Hiện cửa sổ chat khi khách truy cập trang</p>
        </div>
        <ToggleSwitch checked={autoOpen} onChange={setAutoOpen} />
      </section>

      {/* Welcome message */}
      <section>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Tin nhắn chào mừng</h3>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Chế độ hiển thị</label>
            <select
              value={welcomeMode}
              onChange={(e) => setWelcomeMode(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white transition-colors"
            >
              {WELCOME_MODES.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Nội dung dòng 1</label>
            <input
              type="text"
              value={label1}
              onChange={(e) => setLabel1(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
              placeholder="Xin chào!"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Nội dung dòng 2</label>
            <input
              type="text"
              value={label2}
              onChange={(e) => setLabel2(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
              placeholder="Tôi có thể giúp gì cho bạn?"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">
              Tin nhắn chào mừng chính
            </label>
            <textarea
              value={config.welcome_message}
              onChange={(e) => onChange({ welcome_message: e.target.value })}
              rows={3}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none transition-colors"
              placeholder="Nội dung tin nhắn chào mừng đầy đủ..."
            />
          </div>
        </div>
      </section>

      {/* Reply suggestions */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-700">Gợi ý trả lời</h3>
          <button
            onClick={addSuggestion}
            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium cursor-pointer"
          >
            <Plus size={14} /> Thêm
          </button>
        </div>
        <div className="space-y-2">
          {suggestions.map((s, i) => (
            <div key={i} className="flex gap-2 items-center">
              <MessageCircle size={14} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={s}
                onChange={(e) => updateSuggestion(i, e.target.value)}
                className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
                placeholder={`Gợi ý ${i + 1}`}
              />
              <button
                onClick={() => removeSuggestion(i)}
                className="text-slate-400 hover:text-red-500 transition-colors cursor-pointer p-1"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          {suggestions.length === 0 && (
            <p className="text-xs text-slate-400 italic py-2">Chưa có gợi ý nào.</p>
          )}
        </div>
      </section>

      {/* Sound notification */}
      <section className="flex items-center justify-between py-1">
        <div>
          <p className="text-sm font-medium text-slate-700">Âm thanh thông báo</p>
          <p className="text-xs text-slate-400 mt-0.5">Phát âm thanh khi có tin nhắn mới</p>
        </div>
        <ToggleSwitch checked={soundNotif} onChange={setSoundNotif} />
      </section>

      {/* Delay */}
      <section>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Thời gian hiển thị</h3>
        <div className="space-y-2.5">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="radio"
              name="delayType"
              checked={delayType === 'immediate'}
              onChange={() => setDelayType('immediate')}
              className="accent-blue-600 w-4 h-4"
            />
            <span className="text-sm text-slate-700">Ngay lập tức</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="radio"
              name="delayType"
              checked={delayType === 'delayed'}
              onChange={() => setDelayType('delayed')}
              className="accent-blue-600 w-4 h-4"
            />
            <span className="text-sm text-slate-700">Sau</span>
            {delayType === 'delayed' && (
              <input
                type="number"
                value={delaySeconds}
                onChange={(e) => setDelaySeconds(e.target.value)}
                className="w-16 px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
                min="1"
              />
            )}
            {delayType === 'delayed' && <span className="text-sm text-slate-500">giây</span>}
          </label>
        </div>
      </section>

      {/* Reappearance */}
      <section className="flex items-center justify-between py-1">
        <div>
          <p className="text-sm font-medium text-slate-700">Hiển thị lại</p>
          <p className="text-xs text-slate-400 mt-0.5">Tin nhắn chào xuất hiện lại khi khách quay lại</p>
        </div>
        <ToggleSwitch checked={reappear} onChange={setReappear} />
      </section>
    </div>
  );
}
