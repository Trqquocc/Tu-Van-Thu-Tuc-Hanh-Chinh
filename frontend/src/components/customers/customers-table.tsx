// Customers table: searchable, sortable, with checkboxes + bulk actions + advanced filters
import { useState, useMemo } from 'react';
import { Search, SlidersHorizontal, ChevronUp, ChevronDown } from 'lucide-react';
import { Customer, CustomerType } from '../../data/mock-customers';
import CustomersFilterBar, { FilterCondition, createEmptyFilter, applyFilters } from './customers-filter-bar';
import CustomersBulkActions from './customers-bulk-actions';

interface Props {
  customers: Customer[];
  onSelect: (c: Customer) => void;
  selectedId?: string;
  onRefresh?: () => void;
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

export default function CustomersTable({ customers, onSelect, selectedId, onRefresh }: Props) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('created_at');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<FilterCondition[]>([]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('desc'); }
  }

  const maxLabelLen = useMemo(() => {
    let max = 0;
    for (const c of customers) for (const l of c.labels) if (l.length > max) max = l.length;
    return max;
  }, [customers]);
  const labelMinWidth = maxLabelLen * 8 + 16;

  // Apply search + advanced filters + sort
  const filtered = useMemo(() => {
    let result = customers;
    // Text search
    if (search) {
      const q = search.toLowerCase();
      result = result.filter((c) =>
        c.name.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.phone || '').includes(q),
      );
    }
    // Advanced filters
    result = applyFilters(result, filters);
    // Sort
    return [...result].sort((a, b) => {
      if (sortKey === 'name') {
        const cmp = a.name.localeCompare(b.name);
        return sortDir === 'asc' ? cmp : -cmp;
      }
      const va = a.created_at || '';
      const vb = b.created_at || '';
      const cmp = va < vb ? -1 : va > vb ? 1 : 0;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [customers, search, filters, sortKey, sortDir]);

  // Checkbox helpers
  const allChecked = filtered.length > 0 && filtered.every((c) => checkedIds.has(c.id));
  const someChecked = checkedIds.size > 0;

  function toggleAll() {
    if (allChecked) setCheckedIds(new Set());
    else setCheckedIds(new Set(filtered.map((c) => c.id)));
  }

  function toggleOne(id: string) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function handleBulkDone() {
    setCheckedIds(new Set());
    onRefresh?.();
  }

  function handleOpenFilters() {
    if (!showFilters) {
      setShowFilters(true);
      if (filters.length === 0) setFilters([createEmptyFilter()]);
    } else {
      setShowFilters(false);
      setFilters([]);
    }
  }

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ChevronUp size={12} className="text-gray-300" />;
    return sortDir === 'asc'
      ? <ChevronUp size={12} className="text-blue-600" />
      : <ChevronDown size={12} className="text-blue-600" />;
  }

  return (
    <div className="flex flex-col h-full">
      {/* Bulk actions bar */}
      {someChecked && (
        <CustomersBulkActions
          selectedIds={[...checkedIds]}
          onClear={() => setCheckedIds(new Set())}
          onDone={handleBulkDone}
        />
      )}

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
        <button
          onClick={handleOpenFilters}
          className={`flex items-center gap-1.5 px-3 py-2 text-sm border rounded-lg transition-colors ${
            showFilters
              ? 'text-blue-700 border-blue-300 bg-blue-50'
              : 'text-gray-600 border-gray-200 hover:bg-gray-50'
          }`}
        >
          <SlidersHorizontal size={14} />
          Lọc{filters.length > 0 ? ` (${filters.length})` : ''}
        </button>
        <span className="text-xs text-gray-400 ml-auto">{filtered.length} kết quả</span>
      </div>

      {/* Advanced filter bar */}
      {showFilters && (
        <CustomersFilterBar
          filters={filters}
          onChange={setFilters}
          onClose={() => { setShowFilters(false); setFilters([]); }}
        />
      )}

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm min-w-[700px]">
          <thead className="sticky top-0 bg-gray-50 border-b border-gray-100 z-10">
            <tr>
              <th className="px-4 py-3 w-10">
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={toggleAll}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
              </th>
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
                className={`cursor-pointer transition-colors hover:bg-blue-50/40 ${
                  selectedId === c.id ? 'bg-blue-50' : checkedIds.has(c.id) ? 'bg-blue-50/30' : ''
                }`}
              >
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={checkedIds.has(c.id)}
                    onChange={() => toggleOne(c.id)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                </td>
                <td className="px-4 py-3 whitespace-nowrap" onClick={() => onSelect(c)}>
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-blue-700">{c.name.charAt(0)}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{c.name}</p>
                      {c.email && <p className="text-xs text-gray-400 truncate">{c.email}</p>}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap" onClick={() => onSelect(c)}>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${TYPE_COLORS[c.type]}`}>
                    {TYPE_LABELS[c.type]}
                  </span>
                </td>
                <td className="px-4 py-3" onClick={() => onSelect(c)}>
                  <div className="flex flex-wrap gap-1">
                    {c.labels.map((l) => {
                      const style = getLabelStyle(l);
                      return (
                        <span
                          key={l}
                          className="inline-block text-xs font-medium px-2 py-0.5 rounded text-center"
                          style={{ backgroundColor: style.bg, color: style.text, minWidth: `${labelMinWidth}px` }}
                        >
                          {l}
                        </span>
                      );
                    })}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap" onClick={() => onSelect(c)}>{c.country}</td>
                <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap" onClick={() => onSelect(c)}>{c.city}</td>
                <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap" onClick={() => onSelect(c)}>{c.created_at ? fmt(c.created_at) : '—'}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center py-12 text-sm text-gray-400">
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
