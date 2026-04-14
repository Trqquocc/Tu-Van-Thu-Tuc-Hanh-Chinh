import { useState } from 'react';
import { WidgetConfig } from '../../types';
import ChannelsColorPicker from './channels-color-picker';
import ChannelsAvatarUpload from './channels-avatar-upload';
import ChannelsIconSelector from './channels-icon-selector';

interface Props {
  config: WidgetConfig;
  onChange: (updated: Partial<WidgetConfig>) => void;
}

const CHAT_BUTTON_TYPES = [
  { value: 'icon', label: 'Chỉ icon' },
  { value: 'text', label: 'Chỉ văn bản' },
  { value: 'text-icon', label: 'Văn bản & icon' },
];

function Toggle({ label, hint, value, onToggle }: { label: string; hint: string; value: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center justify-between py-1">
      <div>
        <p className="text-sm font-medium text-slate-700">{label}</p>
        <p className="text-xs text-slate-400 mt-0.5">{hint}</p>
      </div>
      <button onClick={onToggle} className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${value ? 'bg-blue-600' : 'bg-slate-300'}`}>
        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${value ? 'translate-x-6' : 'translate-x-1'}`} />
      </button>
    </div>
  );
}

export default function ChannelsAppearanceTab({ config, onChange }: Props) {
  const [chatButtonType, setChatButtonType] = useState('icon');
  const [selectedIcon, setSelectedIcon] = useState('MessageSquare');
  const [teamAvatarUrl, setTeamAvatarUrl] = useState('');
  const [showMemberAvatars, setShowMemberAvatars] = useState(true);
  const [showBranding, setShowBranding] = useState(true);
  const [language, setLanguage] = useState('vi');
  const [posX, setPosX] = useState('20');
  const [posY, setPosY] = useState('20');

  return (
    <div className="space-y-7">
      {/* Theme color */}
      <section>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Màu chủ đề</h3>
        <ChannelsColorPicker
          value={config.theme_color}
          onChange={(hex) => onChange({ theme_color: hex })}
        />
      </section>

      {/* Header texts */}
      <section>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Văn bản tiêu đề</h3>
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white transition-colors"
            >
              <option value="vi">VN Tiếng Việt</option>
              <option value="en">EN English</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Nhãn (Label)</label>
            <input
              type="text"
              value={config.header_title}
              onChange={(e) => onChange({ header_title: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
              placeholder="Tư vấn thủ tục hành chính"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Khẩu hiệu (Tagline)</label>
            <input
              type="text"
              value={config.header_subtitle}
              onChange={(e) => onChange({ header_subtitle: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
              placeholder="Hỗ trợ 24/7"
            />
          </div>
        </div>
      </section>

      {/* Team avatar */}
      <section>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Avatar nhóm</h3>
        <ChannelsAvatarUpload value={teamAvatarUrl} onChange={setTeamAvatarUrl} />
      </section>

      {/* Position */}
      <section>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Vị trí</h3>
        <div className="flex gap-3 mb-3">
          {['bottom-left', 'bottom-right'].map((pos) => (
            <button
              key={pos}
              onClick={() => onChange({ widget_position: pos })}
              className={`px-4 py-2.5 text-sm rounded-xl border transition-all cursor-pointer ${
                config.widget_position === pos
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/20'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-blue-600'
              }`}
            >
              {pos === 'bottom-left' ? 'Trái' : 'Phải'}
            </button>
          ))}
        </div>
        <div className="flex gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Khoảng cách X (px)</label>
            <input
              type="number"
              value={posX}
              onChange={(e) => setPosX(e.target.value)}
              className="w-24 px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Khoảng cách Y (px)</label>
            <input
              type="number"
              value={posY}
              onChange={(e) => setPosY(e.target.value)}
              className="w-24 px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
            />
          </div>
        </div>
      </section>

      {/* Chat button type */}
      <section>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Kiểu nút chat</h3>
        <div className="space-y-2.5">
          {CHAT_BUTTON_TYPES.map((t) => (
            <label key={t.value} className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="radio"
                name="chatButtonType"
                value={t.value}
                checked={chatButtonType === t.value}
                onChange={() => setChatButtonType(t.value)}
                className="accent-blue-600 w-4 h-4"
              />
              <span className="text-sm text-slate-700">{t.label}</span>
            </label>
          ))}
        </div>
      </section>

      {/* Icon selection */}
      <section>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Icon</h3>
        <ChannelsIconSelector value={selectedIcon} onChange={setSelectedIcon} />
      </section>

      {/* Toggles */}
      <section className="space-y-4">
        <Toggle
          label="Hiển thị avatar thành viên"
          hint="Hiện avatar đại diện trong cửa sổ chat"
          value={showMemberAvatars}
          onToggle={() => setShowMemberAvatars(!showMemberAvatars)}
        />
        <Toggle
          label="Hiển thị thương hiệu"
          hint="Dòng chữ thương hiệu ở cuối widget"
          value={showBranding}
          onToggle={() => setShowBranding(!showBranding)}
        />
      </section>
    </div>
  );
}
