import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import apiClient from '../../api/api-client';

const LABEL_COLORS = [
  'bg-blue-100 text-blue-700',
  'bg-blue-100 text-blue-700',
  'bg-green-100 text-green-700',
  'bg-orange-100 text-orange-700',
  'bg-pink-100 text-pink-700',
];

const PRESET_LABELS = ['Sales', 'Support', 'Complaint', 'Positive Feedback', 'Marketing'];

interface Props {
  visitorId: string;
  labels: string[];
  /** Called after a label is successfully added or removed so parent can sync */
  onChange: (labels: string[]) => void;
}

/**
 * Customer label list with add (POST) and remove (DELETE) backed by API.
 */
export default function InboxProfileLabels({ visitorId, labels, onChange }: Props) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd() {
    const name = draft.trim();
    if (!name) { setAdding(false); return; }
    if (labels.includes(name)) { setDraft(''); setAdding(false); return; }
    await addLabelByName(name);
    setDraft('');
    setAdding(false);
  }

  async function addLabelByName(name: string) {
    if (labels.includes(name)) return;
    setSaving(true);
    setError(null);
    try {
      await apiClient.post(`/visitors/${visitorId}/labels`, { label: name });
      onChange([...labels, name]);
    } catch {
      setError('Không thể thêm nhãn');
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(lbl: string) {
    setError(null);
    try {
      await apiClient.delete(`/visitors/${visitorId}/labels/${encodeURIComponent(lbl)}`);
      onChange(labels.filter((l) => l !== lbl));
    } catch {
      setError('Không thể xóa nhãn');
    }
  }

  return (
    <div className="px-4 flex flex-wrap gap-1.5">
      {labels.map((lbl, idx) => (
        <span
          key={lbl}
          className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${
            LABEL_COLORS[idx % LABEL_COLORS.length]
          }`}
        >
          {lbl}
          <button
            onClick={() => handleRemove(lbl)}
            className="hover:opacity-70 transition-opacity"
            aria-label={`Xóa nhãn ${lbl}`}
          >
            <X size={10} />
          </button>
        </span>
      ))}

      {adding ? (
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={handleAdd}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd();
            if (e.key === 'Escape') { setDraft(''); setAdding(false); }
          }}
          disabled={saving}
          placeholder="Tên nhãn..."
          className="text-xs border border-blue-300 rounded-full px-2 py-0.5 outline-none focus:ring-1 focus:ring-blue-400 w-24 disabled:opacity-50"
        />
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex items-center gap-0.5 text-xs text-blue-600 hover:text-blue-800 border border-dashed border-blue-300 rounded-full px-2 py-0.5 transition-colors"
        >
          <Plus size={10} />
          Thêm
        </button>
      )}

      {/* Preset label suggestions */}
      {PRESET_LABELS.filter((p) => !labels.includes(p)).length > 0 && (
        <div className="w-full flex flex-wrap gap-1 mt-2">
          <span className="w-full text-[10px] text-gray-400 mb-0.5">Gợi ý:</span>
          {PRESET_LABELS.filter((p) => !labels.includes(p)).map((preset) => (
            <button
              key={preset}
              onClick={() => addLabelByName(preset)}
              disabled={saving}
              className="text-[10px] text-gray-500 border border-dashed border-gray-300 rounded-full px-2 py-0.5 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300 transition-colors disabled:opacity-50"
            >
              + {preset}
            </button>
          ))}
        </div>
      )}

      {error && <div className="w-full text-[10px] text-red-500 mt-1">{error}</div>}
    </div>
  );
}
