// Dialog to pick one or more agents to add to a team.
import { useEffect, useMemo, useState } from 'react';
import { X, Search, Check } from 'lucide-react';
import apiClient from '../../api/api-client';
import type { AgentTeamMember } from '../../types';

interface AgentRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  avatar_url: string | null;
}

interface Props {
  existingMemberIds: string[];
  onClose: () => void;
  onSubmit: (agentIds: string[]) => Promise<void>;
}

function getInitials(name: string): string {
  return name.split(' ').map((w) => w[0]).filter(Boolean).slice(-2).join('').toUpperCase();
}

export default function TeamMemberPicker({ existingMemberIds, onClose, onSubmit }: Props) {
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get<AgentRow[]>('/agents')
      .then((r) => setAgents(r.data.filter((a) => a.is_active)))
      .catch(() => setAgents([]))
      .finally(() => setLoading(false));
  }, []);

  const availableAgents = useMemo(() => {
    const set = new Set(existingMemberIds);
    const q = query.trim().toLowerCase();
    return agents
      .filter((a) => !set.has(a.id))
      .filter((a) => !q || a.full_name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q));
  }, [agents, existingMemberIds, query]);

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
          <h3 className="text-sm font-bold text-gray-900">Thêm thành viên</h3>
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
              placeholder="Tìm theo tên hoặc email..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2">
          {loading ? (
            <div className="px-4 py-4 text-xs text-gray-400">Đang tải...</div>
          ) : availableAgents.length === 0 ? (
            <div className="px-4 py-6 text-xs text-gray-400 italic text-center">
              Không có nhân viên nào phù hợp.
            </div>
          ) : (
            availableAgents.map((a) => {
              const checked = selected.has(a.id);
              return (
                <button
                  key={a.id}
                  onClick={() => toggle(a.id)}
                  className={[
                    'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-left transition-colors',
                    checked ? 'bg-blue-50' : 'hover:bg-gray-50',
                  ].join(' ')}
                >
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-bold flex-shrink-0">
                    {a.avatar_url ? (
                      <img src={a.avatar_url} alt={a.full_name} className="w-8 h-8 rounded-full object-cover" />
                    ) : (
                      getInitials(a.full_name)
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-gray-900 truncate">{a.full_name}</div>
                    <div className="text-[11px] text-gray-500 truncate">{a.email}</div>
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
              {saving ? 'Đang thêm...' : 'Thêm vào phòng ban'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Re-export the member type for consumers that want to share a single import root
export type { AgentTeamMember };
