import { Users, UserCheck, UserPlus, Ghost, Radio } from 'lucide-react';

export type CustomerFilter = 'all' | 'customer' | 'lead' | 'guest' | 'visitors';

interface Props {
  active: CustomerFilter;
  onChange: (f: CustomerFilter) => void;
  counts: { all: number; customer: number; lead: number; guest: number };
}

const FILTERS: { id: CustomerFilter; label: string; icon: React.ReactNode; badge?: string }[] = [
  { id: 'all', label: 'Tất cả', icon: <Users size={16} /> },
  { id: 'customer', label: 'Khách hàng', icon: <UserCheck size={16} /> },
  { id: 'lead', label: 'Tiềm năng', icon: <UserPlus size={16} /> },
  { id: 'guest', label: 'Khách vãng lai', icon: <Ghost size={16} /> },
  { id: 'visitors', label: 'Đang truy cập', icon: <Radio size={16} />, badge: 'live' },
];

export default function CustomersFilterSidebar({ active, onChange, counts }: Props) {
  const getCount = (id: CustomerFilter): number | undefined => {
    if (id === 'visitors') return undefined;
    return counts[id as keyof typeof counts];
  };

  return (
    <aside className="w-52 shrink-0 bg-white border-r border-gray-100 flex flex-col py-4">
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-4 mb-2">
        Lọc
      </p>
      <nav className="space-y-0.5 px-2">
        {FILTERS.map((f) => {
          const count = getCount(f.id);
          const isActive = active === f.id;
          return (
            <button
              key={f.id}
              onClick={() => onChange(f.id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className={isActive ? 'text-blue-600' : 'text-gray-400'}>{f.icon}</span>
                <span>{f.label}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {f.badge === 'live' && (
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-[10px] font-semibold text-red-500">LIVE</span>
                  </span>
                )}
                {count !== undefined && (
                  <span className={`text-xs rounded-full px-1.5 py-0.5 font-semibold ${isActive ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                    {count}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
