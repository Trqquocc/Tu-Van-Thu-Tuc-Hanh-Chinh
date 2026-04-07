// Wait card: optional delay between trigger and conditions
import { Clock } from 'lucide-react';
import { WorkflowWait } from '../../data/mock-workflows';

interface Props {
  wait: WorkflowWait;
  onChange: (wait: WorkflowWait) => void;
}

export default function WorkflowWaitCard({ wait, onChange }: Props) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm border-l-4 border-l-amber-400">
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock size={15} className="text-amber-500" />
          <span className="text-xs font-semibold text-amber-600 uppercase tracking-wide">Chờ</span>
        </div>
        {/* Toggle enable/disable */}
        <button
          onClick={() => onChange({ ...wait, enabled: !wait.enabled })}
          className={[
            'relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none',
            wait.enabled ? 'bg-amber-400' : 'bg-gray-200',
          ].join(' ')}
          title={wait.enabled ? 'Tắt thời gian chờ' : 'Bật thời gian chờ'}
        >
          <span
            className={[
              'inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200',
              wait.enabled ? 'translate-x-4' : 'translate-x-0.5',
            ].join(' ')}
          />
        </button>
      </div>

      <div className="px-4 py-3">
        {wait.enabled ? (
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">Chờ</span>
            <input
              type="number"
              min={1}
              max={1440}
              value={wait.minutes}
              onChange={(e) => {
                const v = Math.max(1, Math.min(1440, Number(e.target.value) || 1));
                onChange({ ...wait, minutes: v });
              }}
              className="w-20 px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-amber-400 text-center"
            />
            <span className="text-sm text-gray-600">phút trước khi tiếp tục</span>
          </div>
        ) : (
          <p className="text-xs text-gray-400">Bật để thêm thời gian chờ trước khi kiểm tra điều kiện</p>
        )}
      </div>
    </div>
  );
}
