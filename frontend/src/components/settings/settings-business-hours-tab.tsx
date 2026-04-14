// Settings business hours tab: day/time grid with toggle per day – persisted to localStorage
import { useState } from 'react';

const STORAGE_KEY = 'business_hours_settings';

const DAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

interface DaySchedule {
  enabled: boolean;
  start: string;
  end: string;
}

type WeekSchedule = DaySchedule[];

const DEFAULT: WeekSchedule = [
  { enabled: true,  start: '08:00', end: '17:00' },
  { enabled: true,  start: '08:00', end: '17:00' },
  { enabled: true,  start: '08:00', end: '17:00' },
  { enabled: true,  start: '08:00', end: '17:00' },
  { enabled: true,  start: '08:00', end: '17:00' },
  { enabled: false, start: '08:00', end: '12:00' },
  { enabled: false, start: '08:00', end: '12:00' },
];

function load(): WeekSchedule {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    if (s) return JSON.parse(s);
  } catch { /* ignore */ }
  return DEFAULT;
}

function Toggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={[
        'relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none',
        enabled ? 'bg-blue-600' : 'bg-gray-200',
      ].join(' ')}
    >
      <span className={[
        'inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform',
        enabled ? 'translate-x-4' : 'translate-x-0.5',
      ].join(' ')} />
    </button>
  );
}

export default function SettingsBusinessHoursTab() {
  const [schedule, setSchedule] = useState<WeekSchedule>(load);
  const [saved, setSaved] = useState(false);

  function update(idx: number, patch: Partial<DaySchedule>) {
    setSchedule((prev) => prev.map((d, i) => i === idx ? { ...d, ...patch } : d));
  }

  function handleSave() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(schedule));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="max-w-lg space-y-6">
      <h2 className="text-base font-bold text-gray-900">Giờ làm việc</h2>
      <p className="text-xs text-gray-500">Cấu hình giờ làm việc để hiển thị trạng thái trực tuyến cho khách hàng.</p>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
          <div className="grid grid-cols-4 gap-4">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Ngày</span>
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Bật</span>
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Bắt đầu</span>
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Kết thúc</span>
          </div>
        </div>
        <div className="divide-y divide-gray-50">
          {schedule.map((day, idx) => (
            <div key={idx} className="px-5 py-3 grid grid-cols-4 gap-4 items-center">
              <span className={['text-sm font-medium', day.enabled ? 'text-gray-800' : 'text-gray-400'].join(' ')}>
                {DAY_LABELS[idx]}
              </span>
              <Toggle enabled={day.enabled} onToggle={() => update(idx, { enabled: !day.enabled })} />
              <input
                type="time"
                value={day.start}
                disabled={!day.enabled}
                onChange={(e) => update(idx, { start: e.target.value })}
                className="px-2 py-1 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-40 disabled:bg-gray-50"
              />
              <input
                type="time"
                value={day.end}
                disabled={!day.enabled}
                onChange={(e) => update(idx, { end: e.target.value })}
                className="px-2 py-1 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-40 disabled:bg-gray-50"
              />
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={handleSave}
        className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
      >
        {saved ? 'Đã lưu!' : 'Lưu thay đổi'}
      </button>
    </div>
  );
}
