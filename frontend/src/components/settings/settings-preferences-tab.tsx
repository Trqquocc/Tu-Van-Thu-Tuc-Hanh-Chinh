// Settings preferences tab: language + notification toggles
import { useState } from 'react';

function Toggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={[
        'relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none',
        enabled ? 'bg-blue-600' : 'bg-gray-200',
      ].join(' ')}
    >
      <span className={[
        'inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200',
        enabled ? 'translate-x-4' : 'translate-x-0.5',
      ].join(' ')} />
    </button>
  );
}

const LANGUAGES = [
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
];

export default function SettingsPreferencesTab() {
  const [language, setLanguage] = useState('vi');
  const [enterToSend, setEnterToSend] = useState(true);
  const [blinkTab, setBlinkTab] = useState(true);
  const [playSound, setPlaySound] = useState(false);

  return (
    <div className="max-w-lg space-y-8">
      <h2 className="text-base font-bold text-gray-900">Tùy chọn</h2>

      {/* Language */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1.5">Ngôn ngữ ứng dụng</label>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
        >
          {LANGUAGES.map((l) => (
            <option key={l.value} value={l.value}>{l.label}</option>
          ))}
        </select>
      </div>

      {/* Notification settings */}
      <div>
        <p className="text-xs font-semibold text-gray-600 mb-3">Thông báo hộp thư đến</p>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-800 font-medium">Enter để gửi</p>
              <p className="text-xs text-gray-400 mt-0.5">Nhấn Enter để gửi tin nhắn thay vì xuống dòng</p>
            </div>
            <Toggle enabled={enterToSend} onToggle={() => setEnterToSend((p) => !p)} />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-800 font-medium">Nhấp nháy tab</p>
              <p className="text-xs text-gray-400 mt-0.5">Nhấp nháy tiêu đề tab khi có tin nhắn mới</p>
            </div>
            <Toggle enabled={blinkTab} onToggle={() => setBlinkTab((p) => !p)} />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-800 font-medium">Phát âm thanh</p>
              <p className="text-xs text-gray-400 mt-0.5">Phát âm thanh khi nhận được tin nhắn mới</p>
            </div>
            <Toggle enabled={playSound} onToggle={() => setPlaySound((p) => !p)} />
          </div>
        </div>
      </div>
    </div>
  );
}
