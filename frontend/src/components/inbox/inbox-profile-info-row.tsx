import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// Persistence key prefix for localStorage visibility state
const VIS_KEY_PREFIX = 'profile_vis_';

interface InfoRowProps {
  icon: React.ElementType;
  label: string;
  value: string;
  fieldKey: string;
  /** Called with the new value when the user commits an edit */
  onSave?: (value: string) => Promise<void>;
  /** When true, value is display-only — no inline editing, no edit cursor/hover */
  readOnly?: boolean;
}

/**
 * Editable info row with show/hide toggle stored in localStorage.
 * Click the value to enter inline edit mode, blur or Enter to save.
 * When readOnly=true the value is display-only; show/hide toggle still works.
 */
export function EditableInfoRow({ icon: Icon, label, value, fieldKey, onSave, readOnly = false }: InfoRowProps) {
  const storageKey = `${VIS_KEY_PREFIX}${fieldKey}`;
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      return stored === null ? true : stored !== 'false';
    } catch {
      return true;
    }
  });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);

  function toggleVisibility() {
    const next = !visible;
    setVisible(next);
    try {
      localStorage.setItem(storageKey, String(next));
    } catch {
      // localStorage may be unavailable
    }
  }

  async function commitEdit() {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed === value || !onSave) return;
    setSaving(true);
    try {
      await onSave(trimmed);
    } finally {
      setSaving(false);
    }
  }

  if (!visible) {
    return (
      <div className="flex items-center gap-2.5 px-4 py-1">
        <Icon size={13} className="text-gray-300 flex-shrink-0" />
        <div className="flex-1 text-[10px] text-gray-300 italic">{label} (ẩn)</div>
        <button
          onClick={toggleVisibility}
          className="text-gray-300 hover:text-gray-500 transition-colors"
          aria-label={`Hiện ${label}`}
        >
          <EyeOff size={11} />
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5 px-4 py-1.5 group">
      <Icon size={13} className="text-gray-400 mt-0.5 flex-shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-[10px] text-gray-400 leading-none mb-0.5">{label}</div>
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') { setDraft(value); setEditing(false); }
            }}
            className="text-xs text-gray-700 border-b border-blue-400 outline-none bg-transparent w-full"
          />
        ) : readOnly ? (
          <div className="text-xs text-gray-700 break-all">
            {value || '—'}
          </div>
        ) : (
          <div
            onClick={() => { setDraft(value); setEditing(true); }}
            className="text-xs text-gray-700 break-all cursor-text hover:text-blue-600 transition-colors"
            title="Nhấn để chỉnh sửa"
          >
            {saving ? <span className="italic text-gray-400">Đang lưu...</span> : (value || '—')}
          </div>
        )}
      </div>
      <button
        onClick={toggleVisibility}
        className="text-gray-300 hover:text-gray-500 transition-colors opacity-0 group-hover:opacity-100 mt-0.5 flex-shrink-0"
        aria-label={`Ẩn ${label}`}
      >
        <Eye size={11} />
      </button>
    </div>
  );
}

interface CollapsibleSectionProps {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

export function CollapsibleSection({ title, children, defaultOpen = true }: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  // Inline chevron SVG to avoid importing lucide just for this helper
  return (
    <div className="border-b border-gray-100 last:border-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-gray-600 uppercase tracking-wider hover:bg-gray-50"
      >
        <span>{title}</span>
        <span className="text-gray-400">{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="pb-3">{children}</div>}
    </div>
  );
}
