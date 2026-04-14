// Trigger selector card: categorized dropdown to pick workflow trigger event
import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Zap, X } from 'lucide-react';
import { TriggerType, WorkflowTrigger } from '../../data/mock-workflows';

interface TriggerOption {
  type: TriggerType;
  label: string;
}

interface TriggerCategory {
  label: string;
  options: TriggerOption[];
}

const TRIGGER_CATEGORIES: TriggerCategory[] = [
  {
    label: 'Hội thoại',
    options: [
      { type: 'customer_message', label: 'Khi khách hàng gửi tin nhắn' },
      { type: 'agent_message', label: 'Khi nhân viên gửi tin nhắn' },
      { type: 'conversation_assigned', label: 'Khi hội thoại được phân công' },
      { type: 'conversation_closed', label: 'Khi hội thoại được đóng' },
      { type: 'customer_waiting', label: 'Khi khách hàng đang chờ phản hồi' },
      { type: 'agent_waiting', label: 'Khi nhân viên đang chờ phản hồi' },
    ],
  },
  {
    label: 'Website',
    options: [
      { type: 'website_visit', label: 'Khi khách hàng truy cập website' },
      { type: 'customer_returns', label: 'Khi khách hàng quay lại website' },
    ],
  },
];

interface Props {
  trigger: WorkflowTrigger | null;
  onChange: (trigger: WorkflowTrigger | null) => void;
}

export default function WorkflowTriggerSelect({ trigger, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  function select(opt: TriggerOption) {
    onChange({ type: opt.type, label: opt.label });
    setOpen(false);
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm border-l-4 border-l-blue-500">
      <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
        <Zap size={15} className="text-blue-500" />
        <span className="text-xs font-semibold text-blue-600 uppercase tracking-wide">Sự kiện kích hoạt</span>
      </div>

      <div className="p-4" ref={ref}>
        {trigger ? (
          <div className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
            <span className="text-sm font-medium text-blue-800">{trigger.label}</span>
            <button
              onClick={() => onChange(null)}
              className="ml-2 text-blue-400 hover:text-blue-600 transition-colors flex-shrink-0"
              title="Xóa kích hoạt"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <div className="relative">
            <button
              onClick={() => setOpen((p) => !p)}
              className="w-full flex items-center justify-between px-3 py-2.5 border border-dashed border-gray-300 rounded-lg text-sm text-gray-400 hover:border-blue-400 hover:text-blue-500 transition-colors bg-gray-50"
            >
              <span>Chọn sự kiện kích hoạt...</span>
              <ChevronDown size={14} className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
            </button>

            {open && (
              <div className="absolute top-full mt-1 left-0 right-0 bg-white border border-gray-200 rounded-xl shadow-lg z-20 py-2 max-h-72 overflow-y-auto">
                {TRIGGER_CATEGORIES.map((cat) => (
                  <div key={cat.label}>
                    <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                      {cat.label}
                    </div>
                    {cat.options.map((opt) => (
                      <button
                        key={opt.type}
                        onClick={() => select(opt)}
                        className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
