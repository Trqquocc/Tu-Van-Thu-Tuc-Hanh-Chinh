// Header-level dropdown to assign the conversation to an agent team.
// Mirrors the topic button UX: shows current team badge + a popover to pick.
import { useEffect, useRef, useState } from 'react';
import { UsersRound } from 'lucide-react';
import apiClient from '../../api/api-client';
import type { AgentTeam } from '../../types';

interface Props {
  conversationId: string;
  currentTeamId: string | null;
  currentTeamName: string | null;
  onTeamSaved: (teamId: string | null, teamName: string | null) => void;
}

export default function InboxChatTeamButton({
  conversationId,
  currentTeamId,
  currentTeamName,
  onTeamSaved,
}: Props) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [teams, setTeams] = useState<AgentTeam[]>([]);
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  useEffect(() => {
    if (!open || teams.length > 0) return;
    setLoadingTeams(true);
    apiClient
      .get<AgentTeam[]>('/teams')
      .then((r) => setTeams(r.data))
      .catch(() => setError('Không thể tải danh sách nhóm'))
      .finally(() => setLoadingTeams(false));
  }, [open, teams.length]);

  async function selectTeam(teamId: string | null, teamName: string | null) {
    if (teamId === currentTeamId) { setOpen(false); return; }
    setSaving(true);
    setError(null);
    try {
      const res = await apiClient.patch<{ assigned_team_id: string | null; assigned_team_name: string | null }>(
        `/conversations/${conversationId}/assign-team`,
        { team_id: teamId }
      );
      onTeamSaved(res.data.assigned_team_id, res.data.assigned_team_name ?? teamName);
      setOpen(false);
    } catch {
      setError('Không thể chuyển nhóm');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="relative flex items-center gap-1" ref={dropdownRef}>
      {currentTeamName && (
        <span className="text-[10px] bg-indigo-50 text-indigo-700 rounded-full px-1.5 py-0.5 font-medium max-w-[110px] truncate">
          {currentTeamName}
        </span>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={saving}
        className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-indigo-600 border border-gray-200 rounded-lg hover:border-indigo-300 transition-colors disabled:opacity-50"
        title={currentTeamName ? 'Chuyển nhóm' : 'Gán nhóm'}
      >
        <UsersRound size={14} />
      </button>

      {open && (
        <div className="absolute right-0 top-9 z-50 bg-white border border-gray-200 rounded-lg shadow-lg w-56 py-1 max-h-72 overflow-y-auto">
          {currentTeamId && (
            <button
              onClick={() => selectTeam(null, null)}
              className="w-full text-left px-3 py-1.5 text-xs text-red-500 hover:bg-red-50 transition-colors"
            >
              Bỏ gán nhóm
            </button>
          )}
          {loadingTeams && (
            <div className="px-3 py-2 text-xs text-gray-400 italic">Đang tải...</div>
          )}
          {!loadingTeams && teams.length === 0 && (
            <div className="px-3 py-2 text-xs text-gray-400 italic">
              Chưa có nhóm. Vào trang “Nhóm” để tạo.
            </div>
          )}
          {teams.map((t) => (
            <button
              key={t.id}
              onClick={() => selectTeam(t.id, t.name)}
              className={[
                'w-full text-left px-3 py-1.5 text-xs transition-colors',
                t.id === currentTeamId ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-gray-700 hover:bg-gray-50',
              ].join(' ')}
            >
              <div className="truncate">{t.name}</div>
              <div className="text-[10px] text-gray-400">{t.member_count} thành viên</div>
            </button>
          ))}
        </div>
      )}
      {error && <span className="text-[10px] text-red-500">{error}</span>}
    </div>
  );
}
