// Advanced filter bar for customers: filter by field + operator + value
import { Plus, X } from 'lucide-react';

export interface FilterCondition {
  id: number;
  field: string;
  operator: string;
  value: string;
}

interface Props {
  filters: FilterCondition[];
  onChange: (filters: FilterCondition[]) => void;
  onClose: () => void;
}

const FILTER_FIELDS = [
  { key: 'name', label: 'Tên' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Số điện thoại' },
  { key: 'country', label: 'Quốc gia' },
  { key: 'city', label: 'Thành phố' },
  { key: 'type', label: 'Loại khách' },
  { key: 'labels', label: 'Nhãn' },
];

// Operators that don't need a value input
const NO_VALUE_OPERATORS = ['has_value', 'no_value'];

const FILTER_OPERATORS = [
  { key: 'has_value', label: 'Có giá trị' },
  { key: 'no_value', label: 'Không có giá trị' },
  { key: 'is', label: 'Là' },
  { key: 'is_not', label: 'Không là' },
  { key: 'contains', label: 'Chứa' },
  { key: 'not_contains', label: 'Không chứa' },
  { key: 'begins_with', label: 'Bắt đầu bằng' },
];

let nextFilterId = 1;

export function createEmptyFilter(): FilterCondition {
  return { id: nextFilterId++, field: 'name', operator: 'contains', value: '' };
}

export function applyFilters<T extends Record<string, any>>(items: T[], filters: FilterCondition[]): T[] {
  if (filters.length === 0) return items;

  return items.filter((item) =>
    filters.every((f) => {
      const raw = item[f.field];
      // For labels (array field), join as string
      const val = Array.isArray(raw) ? raw.join(', ') : String(raw ?? '');
      const lower = val.toLowerCase();
      const fv = f.value.toLowerCase();

      switch (f.operator) {
        case 'has_value': return val.length > 0;
        case 'no_value': return val.length === 0;
        case 'is': return lower === fv;
        case 'is_not': return lower !== fv;
        case 'contains': return lower.includes(fv);
        case 'not_contains': return !lower.includes(fv);
        case 'begins_with': return lower.startsWith(fv);
        default: return true;
      }
    }),
  );
}

export default function CustomersFilterBar({ filters, onChange, onClose }: Props) {
  function updateFilter(id: number, patch: Partial<FilterCondition>) {
    onChange(filters.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }

  function removeFilter(id: number) {
    const next = filters.filter((f) => f.id !== id);
    if (next.length === 0) onClose();
    else onChange(next);
  }

  function addFilter() {
    onChange([...filters, createEmptyFilter()]);
  }

  return (
    <div className="px-4 py-3 bg-blue-50/50 border-b border-blue-100 space-y-2">
      {filters.map((f) => (
        <div key={f.id} className="flex items-center gap-2 flex-wrap">
          {/* Field */}
          <select
            value={f.field}
            onChange={(e) => updateFilter(f.id, { field: e.target.value })}
            className="px-2 py-1.5 text-sm border border-gray-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            {FILTER_FIELDS.map((ff) => (
              <option key={ff.key} value={ff.key}>{ff.label}</option>
            ))}
          </select>

          {/* Operator */}
          <select
            value={f.operator}
            onChange={(e) => updateFilter(f.id, { operator: e.target.value })}
            className="px-2 py-1.5 text-sm border border-gray-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            {FILTER_OPERATORS.map((op) => (
              <option key={op.key} value={op.key}>{op.label}</option>
            ))}
          </select>

          {/* Value (hidden for has_value / no_value) */}
          {!NO_VALUE_OPERATORS.includes(f.operator) && (
            <input
              type="text"
              value={f.value}
              onChange={(e) => updateFilter(f.id, { value: e.target.value })}
              placeholder="Nhập giá trị..."
              className="px-2 py-1.5 text-sm border border-gray-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 w-44"
            />
          )}

          <button
            onClick={() => removeFilter(f.id)}
            className="p-1 text-gray-400 hover:text-red-500 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      ))}

      <div className="flex items-center gap-2">
        <button
          onClick={addFilter}
          className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium"
        >
          <Plus size={12} />
          Thêm bộ lọc
        </button>
        <button
          onClick={onClose}
          className="text-xs text-gray-500 hover:text-gray-700 ml-2"
        >
          Xoá tất cả
        </button>
      </div>
    </div>
  );
}
