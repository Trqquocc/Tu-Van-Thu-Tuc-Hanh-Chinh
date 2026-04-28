// Right-pane details for the selected team: metadata, rename/delete, members.
import { useState } from 'react';
import { Hash, Pencil, Plus, Trash2, UserPlus, X } from 'lucide-react';
import type { AgentTeamDetail } from '../../types';
import TeamCreateDialog from './team-create-dialog';
import TeamMemberPicker from './team-member-picker';
import TeamChannelPicker from './team-channel-picker';

interface Props {
  team: AgentTeamDetail;
  loading: boolean;
  onRename: (id: string, name: string, description: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onAddMembers: (id: string, agentIds: string[]) => Promise<void>;
  onRemoveMember: (id: string, agentId: string) => Promise<void>;
  onAddChannels: (id: string, channelIds: string[]) => Promise<void>;
  onRemoveChannel: (id: string, channelId: string) => Promise<void>;
}

function getInitials(name: string): string {
  return name.split(' ').map((w) => w[0]).filter(Boolean).slice(-2).join('').toUpperCase();
}

export default function TeamDetailPanel({
  team,
  loading,
  onRename,
  onDelete,
  onAddMembers,
  onRemoveMember,
  onAddChannels,
  onRemoveChannel,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [showChannelPicker, setShowChannelPicker] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function handleDelete() {
    await onDelete(team.id);
    setConfirmDelete(false);
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-5">
      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-100 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-gray-900 truncate">{team.name}</h1>
            <p className="text-sm text-gray-500 mt-1 whitespace-pre-line">
              {team.description || <span className="italic text-gray-400">Chưa có mô tả</span>}
            </p>
            <p className="text-xs text-gray-400 mt-2">
              {team.member_count} thành viên
            </p>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={() => setEditing(true)}
              className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
              title="Đổi tên / mô tả"
            >
              <Pencil size={14} />
            </button>
            {!team.is_default && (
              <button
                onClick={() => setConfirmDelete(true)}
                className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                title="Xóa phòng ban"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Members */}
      <div className="bg-white rounded-xl border border-gray-100 p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-gray-900">Thành viên</h2>
          <button
            onClick={() => setShowPicker(true)}
            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium"
          >
            <UserPlus size={13} />
            Thêm thành viên
          </button>
        </div>

        {loading ? (
          <div className="text-xs text-gray-400 py-3">Đang tải...</div>
        ) : team.members.length === 0 ? (
          <div className="text-xs text-gray-400 italic py-3">
            Chưa có thành viên. Bấm “Thêm thành viên” để bắt đầu.
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {team.members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-2.5 group">
                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-bold flex-shrink-0">
                  {m.avatar_url ? (
                    <img src={m.avatar_url} alt={m.full_name} className="w-8 h-8 rounded-full object-cover" />
                  ) : (
                    getInitials(m.full_name)
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-gray-900 truncate">
                    {m.full_name}
                    {m.role === 'admin' && (
                      <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 font-medium">
                        Admin
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-gray-500 truncate">{m.email}</div>
                </div>
                <button
                  onClick={() => onRemoveMember(team.id, m.agent_id)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                  title="Xóa khỏi phòng ban"
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Channels */}
      <div className="bg-white rounded-xl border border-gray-100 p-5">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-sm font-bold text-gray-900">Kênh phụ trách</h2>
          <button
            onClick={() => setShowChannelPicker(true)}
            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium"
          >
            <Plus size={13} />
            Gán kênh
          </button>
        </div>
        <p className="text-[11px] text-gray-400 mb-3">
          Hội thoại mới từ kênh có <em>đúng một phòng ban</em> sẽ tự gán cho phòng ban đó.
          Nếu kênh có nhiều phòng ban, admin cần phân công thủ công.
        </p>

        {team.channels.length === 0 ? (
          <div className="text-xs text-gray-400 italic py-3">
            Chưa có kênh nào. Phòng ban sẽ không tự nhận hội thoại mới.
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {team.channels.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5 group">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-700 flex-shrink-0">
                  <Hash size={14} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-gray-900 truncate">
                    {c.channel_name}
                    {!c.is_active && (
                      <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-600 font-medium">
                        Tắt
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-gray-500 truncate">{c.header_title}</div>
                </div>
                <button
                  onClick={() => onRemoveChannel(team.id, c.channel_id)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                  title="Gỡ kênh khỏi phòng ban"
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Channel picker */}
      {showChannelPicker && (
        <TeamChannelPicker
          existingChannelIds={team.channels.map((c) => c.channel_id)}
          onClose={() => setShowChannelPicker(false)}
          onSubmit={async (ids) => {
            await onAddChannels(team.id, ids);
            setShowChannelPicker(false);
          }}
        />
      )}

      {/* Rename dialog */}
      {editing && (
        <TeamCreateDialog
          title="Sửa phòng ban"
          initialName={team.name}
          initialDescription={team.description ?? ''}
          onClose={() => setEditing(false)}
          onSubmit={async (name, description) => {
            await onRename(team.id, name, description);
            setEditing(false);
          }}
        />
      )}

      {/* Add member picker */}
      {showPicker && (
        <TeamMemberPicker
          existingMemberIds={team.members.map((m) => m.agent_id)}
          onClose={() => setShowPicker(false)}
          onSubmit={async (ids) => {
            await onAddMembers(team.id, ids);
            setShowPicker(false);
          }}
        />
      )}

      {/* Confirm delete */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => setConfirmDelete(false)}
        >
          <div
            className="bg-white rounded-xl shadow-xl w-full max-w-sm mx-4 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-gray-900 mb-1">Xóa phòng ban?</h3>
            <p className="text-xs text-gray-500 mb-4">
              Các hội thoại đang gán vào phòng ban sẽ chuyển về trạng thái chưa gán. Nhân viên hiện
              tại trong phòng ban sẽ không còn thấy những hội thoại đó.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Hủy
              </button>
              <button
                onClick={handleDelete}
                className="px-3 py-1.5 text-sm bg-red-600 text-white hover:bg-red-700 rounded-lg"
              >
                Xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
