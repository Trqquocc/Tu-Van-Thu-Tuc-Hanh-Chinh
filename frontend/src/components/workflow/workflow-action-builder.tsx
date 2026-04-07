// Action builder card: list of actions with type selector and dynamic config fields
import { PlayCircle, Plus, Trash2 } from 'lucide-react';
import { ActionType, WorkflowAction } from '../../data/mock-workflows';

// ── Action catalog ────────────────────────────────────────────────────────────

interface ActionMeta {
  type: ActionType;
  label: string;
  configFields: ConfigFieldDef[];
}

interface ConfigFieldDef {
  key: string;
  label: string;
  kind: 'text' | 'textarea' | 'select';
  placeholder?: string;
  options?: { value: string; label: string }[];
}

const ACTION_META: ActionMeta[] = [
  {
    type: 'send_message',
    label: 'Gửi tin nhắn',
    configFields: [{ key: 'message', label: 'Nội dung tin nhắn', kind: 'textarea', placeholder: 'Nhập nội dung...' }],
  },
  {
    type: 'send_discount',
    label: 'Gửi mã giảm giá',
    configFields: [{ key: 'code', label: 'Mã giảm giá', kind: 'text', placeholder: 'VD: SUMMER20' }],
  },
  {
    type: 'assign_to',
    label: 'Phân công cho',
    configFields: [
      {
        key: 'target',
        label: 'Phân công đến',
        kind: 'select',
        options: [
          { value: 'bot', label: 'Bot' },
          { value: 'agent_online', label: 'Nhân viên đang online' },
          { value: 'agent_1', label: 'Nhân viên A' },
          { value: 'agent_2', label: 'Nhân viên B' },
        ],
      },
    ],
  },
  { type: 'unassign', label: 'Bỏ phân công', configFields: [] },
  { type: 'close_conversation', label: 'Đóng hội thoại', configFields: [] },
  { type: 'reopen_conversation', label: 'Mở lại hội thoại', configFields: [] },
  { type: 'mark_spam', label: 'Đánh dấu spam', configFields: [] },
  {
    type: 'send_note',
    label: 'Gửi ghi chú',
    configFields: [{ key: 'note', label: 'Nội dung ghi chú', kind: 'textarea', placeholder: 'Nhập ghi chú nội bộ...' }],
  },
  {
    type: 'add_topic',
    label: 'Thêm chủ đề',
    configFields: [{ key: 'topic', label: 'Tên chủ đề', kind: 'text', placeholder: 'VD: Hỗ trợ kỹ thuật' }],
  },
  {
    type: 'add_label',
    label: 'Thêm nhãn',
    configFields: [{ key: 'label', label: 'Tên nhãn', kind: 'text', placeholder: 'VD: VIP' }],
  },
  {
    type: 'remove_label',
    label: 'Xóa nhãn',
    configFields: [{ key: 'label', label: 'Tên nhãn cần xóa', kind: 'text', placeholder: 'VD: VIP' }],
  },
  {
    type: 'add_customer_note',
    label: 'Thêm ghi chú khách hàng',
    configFields: [{ key: 'note', label: 'Ghi chú', kind: 'textarea', placeholder: 'Nhập ghi chú...' }],
  },
];

function getMeta(type: ActionType): ActionMeta {
  return ACTION_META.find((m) => m.type === type) ?? ACTION_META[0];
}

// ── Props ────────────────────────────────────────────────────────────────────

interface Props {
  actions: WorkflowAction[];
  onChange: (actions: WorkflowAction[]) => void;
}

function makeId() { return `a${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }

// ── Sub-components ────────────────────────────────────────────────────────────

function ConfigField({
  def,
  value,
  onChange,
}: {
  def: ConfigFieldDef;
  value: string;
  onChange: (v: string) => void;
}) {
  const base = 'w-full px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 bg-white';
  if (def.kind === 'textarea') {
    return (
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={def.placeholder}
        rows={2}
        className={`${base} resize-none`}
      />
    );
  }
  if (def.kind === 'select') {
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} className={base}>
        <option value="">-- Chọn --</option>
        {def.options?.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    );
  }
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={def.placeholder}
      className={base}
    />
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function WorkflowActionBuilder({ actions, onChange }: Props) {
  function addAction() {
    const meta = ACTION_META[0];
    const config: Record<string, string> = {};
    meta.configFields.forEach((f) => { config[f.key] = ''; });
    onChange([...actions, { id: makeId(), type: meta.type, config }]);
  }

  function removeAction(id: string) {
    onChange(actions.filter((a) => a.id !== id));
  }

  function changeType(id: string, type: ActionType) {
    const meta = getMeta(type);
    const config: Record<string, string> = {};
    meta.configFields.forEach((f) => { config[f.key] = ''; });
    onChange(actions.map((a) => (a.id === id ? { ...a, type, config } : a)));
  }

  function updateConfig(id: string, key: string, value: string) {
    onChange(
      actions.map((a) =>
        a.id === id ? { ...a, config: { ...a.config, [key]: value } } : a
      )
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm border-l-4 border-l-blue-500">
      <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
        <PlayCircle size={15} className="text-blue-500" />
        <span className="text-xs font-semibold text-blue-600 uppercase tracking-wide">Hành động</span>
      </div>

      <div className="p-4 space-y-3">
        {actions.length === 0 && (
          <p className="text-xs text-gray-400 py-1">Chưa có hành động — thêm ít nhất một hành động</p>
        )}

        {actions.map((action, idx) => {
          const meta = getMeta(action.type);
          return (
            <div key={action.id} className="border border-gray-100 rounded-lg p-3 bg-gray-50 space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 font-medium w-5 text-center">{idx + 1}</span>
                <select
                  value={action.type}
                  onChange={(e) => changeType(action.id, e.target.value as ActionType)}
                  className="flex-1 px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 bg-white"
                >
                  {ACTION_META.map((m) => (
                    <option key={m.type} value={m.type}>{m.label}</option>
                  ))}
                </select>
                <button
                  onClick={() => removeAction(action.id)}
                  className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
                  title="Xóa hành động"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {meta.configFields.map((field) => (
                <div key={field.key} className="pl-7">
                  <label className="block text-xs text-gray-500 mb-1">{field.label}</label>
                  <ConfigField
                    def={field}
                    value={action.config[field.key] ?? ''}
                    onChange={(v) => updateConfig(action.id, field.key, v)}
                  />
                </div>
              ))}
            </div>
          );
        })}

        <button
          onClick={addAction}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-blue-600 border border-dashed border-blue-300 rounded-lg hover:bg-blue-50 transition-colors"
        >
          <Plus size={13} />
          Thêm hành động
        </button>
      </div>
    </div>
  );
}
