// Condition builder card: AND-chained condition rows with field/operator/value selectors
import { GitBranch, Plus, Trash2 } from 'lucide-react';
import { ConditionField, ConditionOperator, WorkflowCondition } from '../../data/mock-workflows';

// ── Field catalog ────────────────────────────────────────────────────────────

interface FieldOption { value: ConditionField; label: string; type: 'text' | 'time' | 'select' }
interface FieldCategory { label: string; options: FieldOption[] }

const FIELD_CATEGORIES: FieldCategory[] = [
  {
    label: 'Hội thoại',
    options: [
      { value: 'assigned_agent', label: 'Nhân viên phụ trách', type: 'text' },
      { value: 'conversation_status', label: 'Trạng thái hội thoại', type: 'select' },
      { value: 'topic', label: 'Chủ đề', type: 'text' },
      { value: 'last_message_customer', label: 'Tin nhắn cuối (khách)', type: 'text' },
      { value: 'time_last_message_customer', label: 'Thời gian tin nhắn cuối (khách)', type: 'time' },
      { value: 'last_message_agent', label: 'Tin nhắn cuối (nhân viên)', type: 'text' },
      { value: 'time_last_message_agent', label: 'Thời gian tin nhắn cuối (nhân viên)', type: 'time' },
    ],
  },
  {
    label: 'Tin nhắn',
    options: [
      { value: 'message_content', label: 'Nội dung tin nhắn', type: 'text' },
    ],
  },
  {
    label: 'Thao tác',
    options: [
      { value: 'trigger_time', label: 'Thời điểm kích hoạt', type: 'time' },
      { value: 'current_url', label: 'URL hiện tại', type: 'text' },
    ],
  },
  {
    label: 'Kênh',
    options: [
      { value: 'channel_name', label: 'Tên kênh', type: 'text' },
      { value: 'integrated_platform', label: 'Nền tảng tích hợp', type: 'text' },
    ],
  },
  {
    label: 'Khách hàng',
    options: [
      { value: 'customer_label', label: 'Nhãn khách hàng', type: 'text' },
      { value: 'email', label: 'Email', type: 'text' },
      { value: 'customer_note', label: 'Ghi chú khách hàng', type: 'text' },
      { value: 'customer_type', label: 'Loại khách hàng', type: 'select' },
      { value: 'country', label: 'Quốc gia', type: 'text' },
      { value: 'city', label: 'Thành phố', type: 'text' },
      { value: 'timezone', label: 'Múi giờ', type: 'text' },
    ],
  },
];

const ALL_FIELDS = FIELD_CATEGORIES.flatMap((c) => c.options);

const TEXT_OPERATORS: { value: ConditionOperator; label: string }[] = [
  { value: 'equals', label: 'bằng' },
  { value: 'not_equals', label: 'không bằng' },
  { value: 'contains', label: 'chứa' },
  { value: 'not_contains', label: 'không chứa' },
  { value: 'is_empty', label: 'trống' },
  { value: 'is_not_empty', label: 'không trống' },
];

const TIME_OPERATORS: { value: ConditionOperator; label: string }[] = [
  { value: 'greater_than', label: 'lớn hơn (phút)' },
  { value: 'less_than', label: 'nhỏ hơn (phút)' },
  { value: 'equals', label: 'bằng (phút)' },
];

function getOperators(field: ConditionField) {
  const f = ALL_FIELDS.find((o) => o.value === field);
  return f?.type === 'time' ? TIME_OPERATORS : TEXT_OPERATORS;
}

function noValueNeeded(op: ConditionOperator) {
  return op === 'is_empty' || op === 'is_not_empty';
}

// ── Props ────────────────────────────────────────────────────────────────────

interface Props {
  conditions: WorkflowCondition[];
  onChange: (conditions: WorkflowCondition[]) => void;
}

function makeId() { return `c${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }

// ── Component ────────────────────────────────────────────────────────────────

export default function WorkflowConditionBuilder({ conditions, onChange }: Props) {
  function addCondition() {
    onChange([
      ...conditions,
      { id: makeId(), field: 'message_content', operator: 'contains', value: '' },
    ]);
  }

  function removeCondition(id: string) {
    onChange(conditions.filter((c) => c.id !== id));
  }

  function updateCondition(id: string, patch: Partial<WorkflowCondition>) {
    onChange(conditions.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  function handleFieldChange(id: string, field: ConditionField) {
    const ops = getOperators(field);
    updateCondition(id, { field, operator: ops[0].value, value: '' });
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm border-l-4 border-l-green-500">
      <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
        <GitBranch size={15} className="text-green-500" />
        <span className="text-xs font-semibold text-green-600 uppercase tracking-wide">Điều kiện</span>
        <span className="ml-auto text-xs text-gray-400">Tất cả điều kiện phải đúng (VÀ)</span>
      </div>

      <div className="p-4 space-y-2">
        {conditions.length === 0 && (
          <p className="text-xs text-gray-400 py-1">Chưa có điều kiện — quy trình sẽ chạy với mọi sự kiện</p>
        )}

        {conditions.map((cond, idx) => {
          const operators = getOperators(cond.field);
          const hideValue = noValueNeeded(cond.operator);
          return (
            <div key={cond.id}>
              {idx > 0 && (
                <div className="flex items-center gap-2 py-1">
                  <div className="flex-1 h-px bg-gray-100" />
                  <span className="text-xs font-bold text-green-600 px-2 py-0.5 bg-green-50 rounded-full border border-green-200">VÀ</span>
                  <div className="flex-1 h-px bg-gray-100" />
                </div>
              )}
              <div className="flex items-center gap-2 flex-wrap">
                {/* Field */}
                <select
                  value={cond.field}
                  onChange={(e) => handleFieldChange(cond.id, e.target.value as ConditionField)}
                  className="flex-1 min-w-[160px] px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-green-400 bg-white"
                >
                  {FIELD_CATEGORIES.map((cat) => (
                    <optgroup key={cat.label} label={cat.label}>
                      {cat.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>

                {/* Operator */}
                <select
                  value={cond.operator}
                  onChange={(e) => updateCondition(cond.id, { operator: e.target.value as ConditionOperator, value: '' })}
                  className="px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-green-400 bg-white"
                >
                  {operators.map((op) => (
                    <option key={op.value} value={op.value}>{op.label}</option>
                  ))}
                </select>

                {/* Value */}
                {!hideValue && (
                  <input
                    type="text"
                    value={cond.value}
                    onChange={(e) => updateCondition(cond.id, { value: e.target.value })}
                    placeholder="Giá trị..."
                    className="flex-1 min-w-[100px] px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-green-400"
                  />
                )}

                {/* Delete */}
                <button
                  onClick={() => removeCondition(cond.id)}
                  className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
                  title="Xóa điều kiện"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}

        <button
          onClick={addCondition}
          className="flex items-center gap-1.5 mt-1 px-3 py-1.5 text-sm text-green-600 border border-dashed border-green-300 rounded-lg hover:bg-green-50 transition-colors"
        >
          <Plus size={13} />
          Thêm điều kiện
        </button>
      </div>
    </div>
  );
}
