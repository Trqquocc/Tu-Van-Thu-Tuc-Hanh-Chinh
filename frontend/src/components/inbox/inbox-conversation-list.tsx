import { useState } from 'react';
import { Search, Plus } from 'lucide-react';
import { Conversation } from '../../types';
import { TEAMS_ENABLED } from '../../config/feature-flags';

// Semantic customer label colors (auto-assigned by backend based on message content).
// Staff can remove wrong labels via the customer profile panel.
const LABEL_COLORS: Record<string, string> = {
  Sales: 'bg-emerald-100 text-emerald-700 border border-emerald-300',
  Support: 'bg-blue-100 text-blue-700 border border-blue-300',
  Complaint: 'bg-red-100 text-red-700 border border-red-300',
  Feedback: 'bg-purple-100 text-purple-700 border border-purple-300',
};
const LABEL_DEFAULT_CLS = 'bg-gray-100 text-gray-600 border border-gray-300';

type SortOrder = 'newest' | 'oldest';

interface Props {
  conversations: Conversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  title?: string;
}

function formatRelativeTime(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return `${days} ngày trước`;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .slice(-2)
    .join('')
    .toUpperCase();
}

// Source badge — replaces the previous bot/open status badge.
// Status (bot/agent/closed) is now conveyed via the left border color of each row.
const SOURCE_BADGE: Record<'web' | 'facebook' | 'zalo', { label: string; cls: string }> = {
  web: { label: 'WEB', cls: 'bg-slate-100 text-slate-700' },
  facebook: { label: 'Facebook', cls: 'bg-blue-100 text-blue-700' },
  zalo: { label: 'ZALO', cls: 'bg-sky-100 text-sky-700' },
};

const STATUS_BORDER: Record<Conversation['status'], string> = {
  bot: 'border-l-gray-300',
  agent: 'border-l-green-500',
  closed: 'border-l-gray-200 opacity-60',
  spam: 'border-l-red-400',
};

// Distinct avatar background colors cycling by index
const AVATAR_COLORS = [
  'bg-blue-500',
  'bg-blue-500',
  'bg-emerald-500',
  'bg-orange-500',
  'bg-pink-500',
  'bg-teal-500',
];

export default function InboxConversationList({ conversations, selectedId, onSelect, title = 'Hội thoại' }: Props) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortOrder>('newest');

  const filtered = conversations
    .filter((c) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        (c.visitor_name ?? '').toLowerCase().includes(q) ||
        (c.last_message ?? '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const ta = new Date(a.updated_at).getTime();
      const tb = new Date(b.updated_at).getTime();
      return sort === 'newest' ? tb - ta : ta - tb;
    });

  return (
    <div className="w-[234px] flex-shrink-0 flex flex-col h-full border-r border-gray-200 bg-white">
      {/* Header */}
      <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-gray-800">{title}</span>
        <button
          title="Tạo hội thoại mới"
          className="w-7 h-7 flex items-center justify-center rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
        >
          <Plus size={15} />
        </button>
      </div>

      {/* Search + Sort */}
      <div className="px-3 py-2 border-b border-gray-100 flex items-center gap-2">
        <div className="flex-1 relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm..."
            className="w-full pl-7 pr-2 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-300 text-gray-700"
          />
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortOrder)}
          className="text-xs border border-gray-200 rounded-lg px-1.5 py-1.5 bg-gray-50 text-gray-600 focus:outline-none focus:ring-1 focus:ring-blue-300 cursor-pointer"
        >
          <option value="newest">Mới nhất</option>
          <option value="oldest">Cũ nhất</option>
        </select>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-gray-400 text-xs">
            Không có hội thoại nào
          </div>
        ) : (
          filtered.map((conv, idx) => {
            const isSelected = conv.id === selectedId;
            const visitorLabel = conv.visitor_name || 'Khách vô danh';
            const source = (conv.source ?? 'web') as 'web' | 'facebook' | 'zalo';
            const badge = SOURCE_BADGE[source] ?? SOURCE_BADGE.web;
            const statusBorder = STATUS_BORDER[conv.status] ?? 'border-l-transparent';
            const avatarColor = AVATAR_COLORS[idx % AVATAR_COLORS.length];
            const labels = conv.visitor_labels || [];

            return (
              <button
                key={conv.id}
                onClick={() => onSelect(conv.id)}
                className={[
                  'w-full text-left px-2.5 py-2 border-b border-gray-100 transition-colors',
                  'flex items-start gap-2 border-l-4',
                  isSelected ? 'bg-[#54517b]/10 border-l-[#54517b]' : `hover:bg-gray-50 ${statusBorder}`,
                ].join(' ')}
              >
                {/* Avatar */}
                {conv.visitor_avatar ? (
                  <img
                    src={conv.visitor_avatar}
                    alt={visitorLabel}
                    className="w-8 h-8 rounded-full flex-shrink-0 object-cover"
                  />
                ) : (
                  <div
                    className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-white text-[10px] font-bold ${avatarColor}`}
                  >
                    {getInitials(visitorLabel)}
                  </div>
                )}

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span
                      className={`text-xs truncate ${
                        conv.unread_count > 0 ? 'font-bold text-gray-900' : 'font-medium text-gray-800'
                      }`}
                    >
                      {visitorLabel}
                    </span>
                    <span className="text-[10px] text-gray-400 whitespace-nowrap ml-1 flex-shrink-0">
                      {formatRelativeTime(conv.updated_at)}
                    </span>
                  </div>

                  <p className="text-xs text-gray-500 truncate mb-1.5">
                    {conv.last_message || 'Chưa có tin nhắn'}
                  </p>

                  {/* Auto-assigned semantic labels (Sales/Support/Complaint/...) */}
                  {labels.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-1.5">
                      {labels.slice(0, 3).map((lbl) => (
                        <span
                          key={lbl}
                          className={`text-[9px] font-semibold px-1.5 py-0.5 rounded ${LABEL_COLORS[lbl] || LABEL_DEFAULT_CLS}`}
                          title={`Nhãn: ${lbl}`}
                        >
                          {lbl}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0 ${badge.cls}`}>
                        {badge.label}
                      </span>
                      {TEAMS_ENABLED && conv.assigned_team_name && (
                        <span
                          className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 truncate"
                          title={`Nhóm: ${conv.assigned_team_name}`}
                        >
                          {conv.assigned_team_name}
                        </span>
                      )}
                    </div>
                    {conv.unread_count > 0 && (
                      <span className="text-[10px] font-bold text-white bg-red-500 rounded-full px-1.5 py-0.5 min-w-[18px] text-center flex-shrink-0">
                        {conv.unread_count}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
