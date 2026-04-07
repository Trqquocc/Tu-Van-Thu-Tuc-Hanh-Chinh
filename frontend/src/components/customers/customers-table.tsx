import { useState, useMemo } from 'react';
import { Search, SlidersHorizontal, ChevronUp, ChevronDown } from 'lucide-react';
import { Customer, CustomerType } from '../../data/mock-customers';

interface Props {
  customers: Customer[];
  onSelect: (c: Customer) => void;
  selectedId?: string;
}

type SortKey = 'name' | 'created_at';
type SortDir = 'asc' | 'desc';

const TYPE_LABELS: Record<CustomerType, string> = {
  customer: 'Khách hàng',
  lead: 'Tiềm năng',
  guest: 'Khách vãng lai',
};
const TYPE_COLORS: Record<CustomerType, string> = {
  customer: 'bg-green-100 text-green-700',
  lead: 'bg-blue-100 text-blue-700',
  guest: 'bg-gray-100 text-gray-600',
};

const LABEL_COLOR_MAP: Record<string, { bg: string; text: string }> = {
  'VIP':            { bg: '#FEF3C7', text: '#92400E' },
  'Doanh nghiệp':   { bg: '#DBEAFE', text: '#1E40AF' },
  'Hộ gia đình':    { bg: '#D1FAE5', text: '#065F46' },
  'Sinh viên':      { bg: '#EDE9FE', text: '#5B21B6' },
  'Người cao tuổi': { bg: '#FCE7F3', text: '#9D174D' },
  'Khẩn cấp':       { bg: '#FEE2E2', text: '#991B1B' },
};

const FALLBACK_PALETTE = [
  { bg: '#F0FDF4', text: '#166534' },
  { bg: '#FFF7ED', text: '#9A3412' },
  { bg: '#F0F9FF', text: '#075985' },
  { bg: '#FDF4FF', text: '#7E22CE' },
  { bg: '#ECFDF5', text: '#047857' },
  { bg: '#FEF9C3', text: '#854D0E' },
];

function getLabelStyle(label: string) {
  if (LABEL_COLOR_MAP[label]) return LABEL_COLOR_MAP[label];
  let hash = 0;
  for (let i = 0; i < label.length; i++) hash = (hash * 31 + label.charCodeAt(i)) & 0xffff;
  return FALLBACK_PALETTE[hash % FALLBACK_PALETTE.length];
}

function fmt(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function CustomersTable({ customers, onSelect, selectedId }: Props) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('created_at');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  }

  // Compute max label text length for equal-width badges
  const maxLabelLen = useMemo(() => {
    let max = 0;
    for (const c of customers) {
      for (const l of c.labels) {
        if (l.length > max) max = l.length;
      }
    }
    return max;
  }, [customers]);
  // Approximate min-width: each char ~8px + 16px padding
  const labelMinWidth = maxLabelLen * 8 + 16;

  const filtered = customers
    .filter((c) => {
      const q = search.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.phone || '').includes(q)
      );
    })
    .sort((a, b) => {
      if (sortKey === 'name') {
        const cmp = a.name.localeCompare(b.name);
        return sortDir === 'asc' ? cmp : -cmp;
      }
      // created_at sort
      const va = a.created_at || '';
      const vb = b.created_at || '';
      const cmp = va < vb ? -1 : va > vb ? 1 : 0;
      return sortDir === 'asc' ? cmp : -cmp;
    });

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ChevronUp size={12} className="text-gray-300" />;
    return sortDir === 'asc' ? (
      <ChevronUp size={12} className="text-blue-600" />
    ) : (
      <ChevronDown size={12} className="text-blue-600" />
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 shrink-0">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, email, SĐT..."
            className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 bg-gray-50"
          />
        </div>
        <button className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
          <SlidersHorizontal size={14} />
          Lọc
        </button>
        <span className="text-xs text-gray-400 ml-auto">{filtered.length} kết quả</span>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm min-w-[700px]">
          <thead className="sticky top-0 bg-gray-50 border-b border-gray-100 z-10">
            <tr>
              {[
                { key: 'name' as SortKey, label: 'Tên' },
                { key: null, label: 'Loại' },
                { key: null, label: 'Nhãn' },
                { key: null, label: 'Quốc gia' },
                { key: null, label: 'Thành phố' },
                { key: 'created_at' as SortKey, label: 'Ngày tạo' },
              ].map(({ key, label }) => (
                <th
                  key={label}
                  className={`px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap ${key ? 'cursor-pointer hover:text-gray-700 select-none' : ''}`}
                  onClick={() => key && toggleSort(key)}
                >
                  <div className="flex items-center gap-1">
                    {label}
                    {key && <SortIcon col={key} />}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.map((c) => (
              <tr
                key={c.id}
                onClick={() => onSelect(c)}
                className={`cursor-pointer transition-colors hover:bg-blue-50/40 ${selectedId === c.id ? 'bg-blue-50' : ''}`}
              >
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-blue-700">
                        {c.name.charAt(0)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{c.name}</p>
                      {c.email && <p className="text-xs text-gray-400 truncate">{c.email}</p>}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${TYPE_COLORS[c.type]}`}>
                    {TYPE_LABELS[c.type]}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {c.labels.map((l) => {
                      const style = getLabelStyle(l);
                      return (
                        <span
                          key={l}
                          className="inline-block text-xs font-medium px-2 py-0.5 rounded text-center"
                          style={{
                            backgroundColor: style.bg,
                            color: style.text,
                            minWidth: `${labelMinWidth}px`,
                          }}
                        >
                          {l}
                        </span>
                      );
                    })}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">{c.country}</td>
                <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">{c.city}</td>
                <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{c.created_at ? fmt(c.created_at) : '—'}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center py-12 text-sm text-gray-400">
                  Không tìm thấy kết quả phù hợp.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
