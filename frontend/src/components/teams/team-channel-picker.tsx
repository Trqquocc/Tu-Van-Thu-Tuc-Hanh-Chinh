// Dialog to link one or more channels (kênh) to a team.
import { useEffect, useMemo, useState } from 'react';
import { X, Search, Check } from 'lucide-react';
import apiClient from '../../api/api-client';

interface ChannelRow {
  id: string;
  channel_name: string;
}

interface Props {
  existingChannelIds: string[];
  onClose: () => void;
  onSubmit: (channelIds: string[]) => Promise<void>;
}

export default function TeamChannelPicker({ existingChannelIds, onClose, onSubmit }: Props) {
  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get<ChannelRow[]>('/widget-config/channels')
      .then((r) => setChannels(r.data))
      .catch(() => setChannels([]))
      .finally(() => setLoading(false));
  }, []);

  const availableChannels = useMemo(() => {
    const set = new Set(existingChannelIds);
    const q = query.trim().toLowerCase();
    return channels
      .filter((c) => !set.has(c.id))
      .filter((c) => !q || c.channel_name.toLowerCase().includes(q));
  }, [channels, existingChannelIds, query]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSubmit() {
    if (selected.size === 0) return;
    setSaving(true);
    try {
      await onSubmit(Array.from(selected));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 flex-shrink-0">
          <h3 className="text-sm font-bold text-gray-900">Gán kênh cho phòng ban</h3>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
            <X size={16} />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-gray-100 flex-shrink-0">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo tên kênh..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2">
          {loading ? (
            <div className="px-4 py-4 text-xs text-gray-400">Đang tải...</div>
          ) : availableChannels.length === 0 ? (
            <div className="px-4 py-6 text-xs text-gray-400 italic text-center">
              Không còn kênh nào chưa gán.
            </div>
          ) : (
            availableChannels.map((c) => {
              const checked = selected.has(c.id);
              return (
                <button
                  key={c.id}
                  onClick={() => toggle(c.id)}
                  className={[
                    'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-left transition-colors',
                    checked ? 'bg-blue-50' : 'hover:bg-gray-50',
                  ].join(' ')}
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-gray-900 truncate">{c.channel_name}</div>
                  </div>
                  {checked && <Check size={14} className="text-blue-600 flex-shrink-0" />}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-gray-100 bg-gray-50 rounded-b-xl flex-shrink-0">
          <span className="text-xs text-gray-500">Đã chọn {selected.size}</span>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              disabled={saving}
              className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
            >
              Hủy
            </button>
            <button
              onClick={handleSubmit}
              disabled={saving || selected.size === 0}
              className="px-3 py-1.5 text-sm bg-blue-600 text-white hover:bg-blue-700 rounded-lg disabled:opacity-50"
            >
              {saving ? 'Đang gán...' : 'Gán kênh'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
