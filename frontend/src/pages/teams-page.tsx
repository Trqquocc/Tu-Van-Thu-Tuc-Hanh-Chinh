// Admin-only page: manage agent teams (create/rename/delete, add/remove members)
import { useCallback, useEffect, useState } from 'react';
import { Plus, Users } from 'lucide-react';
import type { AgentTeam, AgentTeamDetail } from '../types';
import teamsApi from '../api/teams-api';
import TeamsList from '../components/teams/teams-list';
import TeamDetailPanel from '../components/teams/team-detail-panel';
import TeamCreateDialog from '../components/teams/team-create-dialog';

export default function TeamsPage() {
  const [teams, setTeams] = useState<AgentTeam[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AgentTeamDetail | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshList = useCallback(async () => {
    setLoadingList(true);
    try {
      const rows = await teamsApi.list();
      setTeams(rows);
      // Auto-select first team if nothing selected yet
      setSelectedId((prev) => prev ?? rows[0]?.id ?? null);
    } catch {
      setError('Không thể tải danh sách phòng ban');
    } finally {
      setLoadingList(false);
    }
  }, []);

  const refreshDetail = useCallback(async (id: string) => {
    setLoadingDetail(true);
    try {
      const d = await teamsApi.get(id);
      setDetail(d);
    } catch {
      setDetail(null);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    refreshList();
  }, [refreshList]);

  useEffect(() => {
    if (selectedId) {
      refreshDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, refreshDetail]);

  async function handleCreate(name: string, description: string) {
    const team = await teamsApi.create({ name, description: description || null });
    setShowCreate(false);
    await refreshList();
    setSelectedId(team.id);
  }

  async function handleDelete(id: string) {
    await teamsApi.remove(id);
    setSelectedId(null);
    await refreshList();
  }

  async function handleRename(id: string, name: string, description: string) {
    await teamsApi.update(id, { name, description: description || null });
    await Promise.all([refreshList(), refreshDetail(id)]);
  }

  async function handleAddMembers(id: string, agentIds: string[]) {
    await teamsApi.addMembers(id, agentIds);
    await Promise.all([refreshList(), refreshDetail(id)]);
  }

  async function handleRemoveMember(id: string, agentId: string) {
    await teamsApi.removeMember(id, agentId);
    await Promise.all([refreshList(), refreshDetail(id)]);
  }

  async function handleAddChannels(id: string, channelIds: string[]) {
    await teamsApi.addChannels(id, channelIds);
    await refreshDetail(id);
  }

  async function handleRemoveChannel(id: string, channelId: string) {
    await teamsApi.removeChannel(id, channelId);
    await refreshDetail(id);
  }

  return (
    <div className="flex h-full">
      {/* Left panel: teams list */}
      <aside className="w-64 flex-shrink-0 bg-white border-r border-gray-100 flex flex-col">
        <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <Users size={14} />
            Phòng ban
          </h2>
          <button
            onClick={() => setShowCreate(true)}
            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
            title="Tạo phòng ban mới"
          >
            <Plus size={16} />
          </button>
        </div>

        {error && (
          <div className="px-4 py-2 text-xs text-red-600 bg-red-50 border-b border-red-100">
            {error}
          </div>
        )}

        <TeamsList
          teams={teams}
          selectedId={selectedId}
          loading={loadingList}
          onSelect={setSelectedId}
        />
      </aside>

      {/* Right panel: team details */}
      <div className="flex-1 bg-gray-50 overflow-y-auto">
        {detail ? (
          <TeamDetailPanel
            team={detail}
            loading={loadingDetail}
            onRename={handleRename}
            onDelete={handleDelete}
            onAddMembers={handleAddMembers}
            onRemoveMember={handleRemoveMember}
            onAddChannels={handleAddChannels}
            onRemoveChannel={handleRemoveChannel}
          />
        ) : (
          <div className="flex items-center justify-center h-full text-gray-400 text-sm">
            {loadingList ? 'Đang tải...' : 'Chọn một phòng ban để xem chi tiết'}
          </div>
        )}
      </div>

      {/* Create dialog */}
      {showCreate && (
        <TeamCreateDialog
          onClose={() => setShowCreate(false)}
          onSubmit={handleCreate}
        />
      )}
    </div>
  );
}
