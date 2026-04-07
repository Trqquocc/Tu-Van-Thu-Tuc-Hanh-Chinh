// Settings collaboration tab: chat assignment radio + auto assign toggle
import { useState } from 'react';

type AssignMode = 'manual' | 'auto' | 'channel_default';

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

const ASSIGN_OPTIONS: { value: AssignMode; label: string; description: string }[] = [
  {
    value: 'manual',
    label: 'Thủ công',
    description: 'Nhân viên tự nhận hội thoại từ hộp thư đến',
  },
  {
    value: 'auto',
    label: 'Tự động',
    description: 'Hệ thống tự phân công hội thoại cho nhân viên đang trực tuyến',
  },
  {
    value: 'channel_default',
    label: 'Mặc định theo kênh',
    description: 'Sử dụng cài đặt phân công được cấu hình trên từng kênh',
  },
];

export default function SettingsCollaborationTab() {
  const [assignMode, setAssignMode] = useState<AssignMode>('auto');
  const [autoAssign, setAutoAssign] = useState(true);

  return (
    <div className="max-w-lg space-y-8">
      <h2 className="text-base font-bold text-gray-900">Cộng tác</h2>

      {/* Chat assignment */}
      <div>
        <p className="text-xs font-semibold text-gray-600 mb-3">Phân công hội thoại</p>
        <div className="space-y-3">
          {ASSIGN_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className={[
                'flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors',
                assignMode === opt.value
                  ? 'border-blue-300 bg-blue-50'
                  : 'border-gray-200 bg-white hover:bg-gray-50',
              ].join(' ')}
            >
              <input
                type="radio"
                name="assignMode"
                value={opt.value}
                checked={assignMode === opt.value}
                onChange={() => setAssignMode(opt.value)}
                className="mt-0.5 accent-blue-600"
              />
              <div>
                <p className="text-sm font-medium text-gray-800">{opt.label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{opt.description}</p>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Auto assign toggle */}
      <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-gray-200">
        <div>
          <p className="text-sm font-medium text-gray-800">Tự động phân công</p>
          <p className="text-xs text-gray-400 mt-0.5">Bật tự động phân công hội thoại khi nhân viên trực tuyến</p>
        </div>
        <Toggle enabled={autoAssign} onToggle={() => setAutoAssign((p) => !p)} />
      </div>
    </div>
  );
}
