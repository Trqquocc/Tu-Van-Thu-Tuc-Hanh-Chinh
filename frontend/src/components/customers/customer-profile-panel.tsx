// Customer profile panel: inline-editable fields, field visibility toggles (localStorage), labels + notes via API
import { useState, useEffect } from 'react';
import { X, Settings, MapPin, Tag, Plus, Eye, EyeOff, Check, Pencil } from 'lucide-react';
import { Customer } from '../../data/mock-customers';
import apiClient from '../../api/api-client';
import CitizenProfileSection from './citizen-profile-section';

interface Props {
  customer: Customer;
  onClose: () => void;
}

const TYPE_LABELS: Record<string, string> = {
  customer: 'Khách hàng',
  lead: 'Tiềm năng',
  guest: 'Khách vãng lai',
};

const LABEL_COLOR_MAP: Record<string, { bg: string; text: string; border: string }> = {
  'VIP':            { bg: '#FEF3C7', text: '#92400E', border: '#FCD34D' },
  'Doanh nghiệp':   { bg: '#DBEAFE', text: '#1E40AF', border: '#93C5FD' },
  'Hộ gia đình':    { bg: '#D1FAE5', text: '#065F46', border: '#6EE7B7' },
  'Sinh viên':      { bg: '#EDE9FE', text: '#5B21B6', border: '#C4B5FD' },
  'Người cao tuổi': { bg: '#FCE7F3', text: '#9D174D', border: '#F9A8D4' },
  'Khẩn cấp':       { bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5' },
};

const FALLBACK_PALETTE = [
  { bg: '#F0FDF4', text: '#166534', border: '#86EFAC' },
  { bg: '#FFF7ED', text: '#9A3412', border: '#FDBA74' },
  { bg: '#F0F9FF', text: '#075985', border: '#7DD3FC' },
  { bg: '#FDF4FF', text: '#7E22CE', border: '#E879F9' },
  { bg: '#ECFDF5', text: '#047857', border: '#34D399' },
  { bg: '#FEF9C3', text: '#854D0E', border: '#FDE047' },
];

function getLabelStyle(label: string) {
  if (LABEL_COLOR_MAP[label]) return LABEL_COLOR_MAP[label];
  let hash = 0;
  for (let i = 0; i < label.length; i++) hash = (hash * 31 + label.charCodeAt(i)) & 0xffff;
  return FALLBACK_PALETTE[hash % FALLBACK_PALETTE.length];
}

// Field definitions for visibility control
const FIELD_DEFS = [
  { key: 'phone', label: 'Điện thoại' },
  { key: 'email', label: 'Email' },
  { key: 'country', label: 'Quốc gia' },
  { key: 'city', label: 'Thành phố' },
  { key: 'timezone', label: 'Múi giờ' },
  { key: 'gender', label: 'Giới tính' },
  { key: 'birthday', label: 'Ngày sinh' },
  { key: 'webSessions', label: 'Phiên web' },
] as const;

type FieldKey = typeof FIELD_DEFS[number]['key'];
const STORAGE_KEY = 'customer_profile_field_visibility';

function loadVisibility(): Record<FieldKey, boolean> {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch { /* ignore */ }
  // All visible by default
  return Object.fromEntries(FIELD_DEFS.map((f) => [f.key, true])) as Record<FieldKey, boolean>;
}

function saveVisibility(v: Record<FieldKey, boolean>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(v));
}

// Inline editable field row
function EditableField({
  label, value, visible, onToggleVisibility, onSave,
}: {
  label: string;
  value: string;
  visible: boolean;
  onToggleVisibility: () => void;
  onSave: (v: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  function commit() {
    onSave(draft);
    setEditing(false);
  }

  if (!visible) {
    return (
      <div className="flex justify-between items-center py-1.5 border-b border-gray-50 last:border-0 opacity-40">
        <span className="text-xs text-gray-400 w-28 shrink-0">{label}</span>
        <button onClick={onToggleVisibility} className="text-gray-400 hover:text-gray-600 ml-1" title="Hiện trường này">
          <EyeOff size={12} />
        </button>
      </div>
    );
  }

  return (
    <div className="flex justify-between items-center py-1.5 border-b border-gray-50 last:border-0 group">
      <span className="text-xs text-gray-400 shrink-0 w-28">{label}</span>
      <div className="flex items-center gap-1 flex-1 justify-end">
        {editing ? (
          <>
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setDraft(value); setEditing(false); } }}
              className="text-xs text-gray-700 border-b border-blue-400 outline-none bg-transparent text-right w-32"
            />
            <button onClick={commit} className="text-green-500 hover:text-green-600 shrink-0"><Check size={11} /></button>
          </>
        ) : (
          <>
            <span className="text-xs text-gray-700 text-right truncate max-w-[100px]">{value || '—'}</span>
            <button
              onClick={() => { setDraft(value); setEditing(true); }}
              className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-blue-600 transition-all shrink-0"
            >
              <Pencil size={11} />
            </button>
          </>
        )}
        <button
          onClick={onToggleVisibility}
          className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-gray-500 transition-all shrink-0"
          title="Ẩn trường này"
        >
          <Eye size={11} />
        </button>
      </div>
    </div>
  );
}

function fmtDate(iso?: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('vi-VN');
}

export default function CustomerProfilePanel({ customer, onClose }: Props) {
  const [fields, setFields] = useState({
    name: customer.name,
    phone: customer.phone ?? '',
    email: customer.email ?? '',
    country: customer.country ?? '',
    city: customer.city ?? '',
    timezone: customer.timezone ?? '',
    gender: customer.gender === 'male' ? 'Nam' : customer.gender === 'female' ? 'Nữ' : '',
    birthday: fmtDate(customer.birthday),
    webSessions: String(customer.webSessions ?? ''),
  });
  const [labels, setLabels] = useState<string[]>(customer.labels ?? []);
  const [note, setNote] = useState(customer.note ?? '');
  const [newLabel, setNewLabel] = useState('');
  const [addingLabel, setAddingLabel] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [visibility, setVisibility] = useState<Record<FieldKey, boolean>>(loadVisibility);
  const [savingNote, setSavingNote] = useState(false);
  const [noteTimer, setNoteTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Reset when customer changes
    setFields({
      name: customer.name,
      phone: customer.phone ?? '',
      email: customer.email ?? '',
      country: customer.country ?? '',
      city: customer.city ?? '',
      timezone: customer.timezone ?? '',
      gender: customer.gender === 'male' ? 'Nam' : customer.gender === 'female' ? 'Nữ' : '',
      birthday: fmtDate(customer.birthday),
      webSessions: String(customer.webSessions ?? ''),
    });
    setLabels(customer.labels ?? []);
    setNote(customer.notes ?? customer.note ?? '');
  }, [customer.id]);

  async function patchCustomer(patch: Record<string, unknown>) {
    try {
      await apiClient.patch(`/visitors/${customer.id}`, patch);
    } catch { /* silent – UI already updated */ }
  }

  function handleFieldSave(key: string, value: string) {
    setFields((prev) => ({ ...prev, [key]: value }));
    patchCustomer({ [key]: value });
  }

  function toggleVisibility(key: FieldKey) {
    setVisibility((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveVisibility(next);
      return next;
    });
  }

  async function addLabel() {
    const trimmed = newLabel.trim();
    if (trimmed && !labels.includes(trimmed)) {
      const next = [...labels, trimmed];
      setLabels(next);
      await patchCustomer({ labels: next });
    }
    setNewLabel('');
    setAddingLabel(false);
  }

  async function removeLabel(l: string) {
    const next = labels.filter((x) => x !== l);
    setLabels(next);
    await patchCustomer({ labels: next });
  }

  function handleNoteChange(value: string) {
    setNote(value);
    if (noteTimer) clearTimeout(noteTimer);
    const t = setTimeout(async () => {
      setSavingNote(true);
      await patchCustomer({ notes: value });
      setSavingNote(false);
    }, 800);
    setNoteTimer(t);
  }

  return (
    <aside className="w-80 shrink-0 bg-white border-l border-gray-100 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 shrink-0">
        <h3 className="text-sm font-semibold text-gray-900">Hồ sơ khách hàng</h3>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowSettings((v) => !v)}
            className={['p-1.5 rounded-lg hover:bg-gray-100 transition-colors', showSettings ? 'text-blue-600' : 'text-gray-400'].join(' ')}
            title="Cài đặt hiển thị trường"
          >
            <Settings size={14} />
          </button>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors">
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Field visibility settings panel */}
      {showSettings && (
        <div className="px-4 py-3 bg-blue-50 border-b border-blue-100">
          <p className="text-xs font-semibold text-blue-700 mb-2">Hiển thị trường thông tin</p>
          <div className="space-y-1">
            {FIELD_DEFS.map((f) => (
              <label key={f.key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visibility[f.key]}
                  onChange={() => toggleVisibility(f.key)}
                  className="accent-blue-600"
                />
                <span className="text-xs text-gray-700">{f.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {/* Map placeholder */}
        <div className="h-28 bg-gradient-to-br from-blue-50 to-green-50 flex items-center justify-center relative shrink-0">
          <div className="text-center">
            <MapPin size={24} className="text-blue-400 mx-auto" />
            <p className="text-xs text-gray-400 mt-1">{fields.city}, {fields.country}</p>
          </div>
          <div className="absolute bottom-2 right-2 bg-white/80 backdrop-blur-sm rounded px-2 py-0.5">
            <p className="text-[10px] text-gray-500">Bản đồ (demo)</p>
          </div>
        </div>

        {/* Identity */}
        <div className="px-4 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
              <span className="text-base font-bold text-blue-700">{fields.name.charAt(0)}</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">{fields.name}</p>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">
                {TYPE_LABELS[customer.type] ?? customer.type}
              </span>
            </div>
          </div>
          <div className="space-y-0.5">
            {FIELD_DEFS.map((f) => (
              <EditableField
                key={f.key}
                label={f.label}
                value={fields[f.key as keyof typeof fields]}
                visible={visibility[f.key]}
                onToggleVisibility={() => toggleVisibility(f.key)}
                onSave={(v) => handleFieldSave(f.key, v)}
              />
            ))}
            <div className="flex justify-between items-start py-1.5">
              <span className="text-xs text-gray-400 w-28 shrink-0">ID</span>
              <span className="text-xs text-gray-500 text-right truncate">{customer.id}</span>
            </div>
            <div className="flex justify-between items-start py-1.5">
              <span className="text-xs text-gray-400 w-28 shrink-0">Lần đầu</span>
              <span className="text-xs text-gray-700 text-right">{fmtDate(customer.firstSeen)}</span>
            </div>
            <div className="flex justify-between items-start py-1.5">
              <span className="text-xs text-gray-400 w-28 shrink-0">Lần cuối</span>
              <span className="text-xs text-gray-700 text-right">{fmtDate(customer.lastSeen)}</span>
            </div>
          </div>
        </div>

        {/* Labels */}
        <div className="px-4 py-3 border-b border-gray-100">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-semibold text-gray-600 flex items-center gap-1.5">
              <Tag size={12} /> Nhãn
            </h4>
            <button
              onClick={() => setAddingLabel(true)}
              className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-0.5 font-medium"
            >
              <Plus size={12} /> Thêm
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {labels.map((l) => {
              const style = getLabelStyle(l);
              return (
                <span
                  key={l}
                  className="flex items-center gap-1 text-xs rounded-full px-2 py-0.5 border font-medium"
                  style={{ backgroundColor: style.bg, color: style.text, borderColor: style.border }}
                >
                  {l}
                  <button onClick={() => removeLabel(l)} className="leading-none hover:opacity-60" style={{ color: style.text }}>×</button>
                </span>
              );
            })}
            {labels.length === 0 && <p className="text-xs text-gray-400 italic">Chưa có nhãn</p>}
          </div>
          {addingLabel && (
            <div className="flex gap-2 mt-2">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addLabel()}
                placeholder="Tên nhãn..."
                autoFocus
                className="flex-1 px-2 py-1 text-xs border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
              />
              <button onClick={addLabel} className="text-xs px-2 py-1 bg-blue-600 text-white rounded-lg hover:bg-blue-700">OK</button>
              <button onClick={() => setAddingLabel(false)} className="text-xs px-2 py-1 text-gray-500 hover:text-gray-700">Hủy</button>
            </div>
          )}
        </div>

        {/* Citizen Profile */}
        <div className="px-4 py-3 border-b border-gray-100">
          <CitizenProfileSection visitorId={customer.id} />
        </div>

        {/* Note */}
        <div className="px-4 py-3 border-b border-gray-100">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-semibold text-gray-600">Ghi chú</h4>
            {savingNote && <span className="text-[10px] text-gray-400">Đang lưu...</span>}
          </div>
          <textarea
            value={note}
            onChange={(e) => handleNoteChange(e.target.value)}
            rows={3}
            placeholder="Thêm ghi chú về khách hàng..."
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 resize-none bg-gray-50"
          />
        </div>

        {/* Activities */}
        <div className="px-4 py-3">
          <h4 className="text-xs font-semibold text-gray-600 mb-3">Hoạt động</h4>
          {(customer.activities ?? []).length === 0 && (
            <p className="text-xs text-gray-400 italic">Chưa có hoạt động.</p>
          )}
          <div className="space-y-3">
            {(customer.activities ?? []).map((a, i) => (
              <div key={i} className="flex gap-2.5">
                <div className="flex flex-col items-center">
                  <div className="w-2 h-2 rounded-full bg-blue-400 mt-0.5 shrink-0" />
                  {i < (customer.activities ?? []).length - 1 && (
                    <div className="w-px flex-1 bg-gray-100 mt-1" />
                  )}
                </div>
                <div className="pb-2">
                  <p className="text-xs text-gray-700">{a.text}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{new Date(a.time).toLocaleString('vi-VN')}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
