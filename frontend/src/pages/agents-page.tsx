// Members page: role tabs + agent list + activity/performance panels.
// Renamed conceptually to "Thành viên" in the sidebar; file kept as agents-page for routing continuity.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { UserPlus } from 'lucide-react';
import apiClient from '../api/api-client';
import AgentsActivityLog from '../components/agents/agents-activity-log';
import AgentsPerformanceCard from '../components/agents/agents-performance-card';
import AgentsInviteModal from '../components/agents/agents-invite-modal';
import { useAuth } from '../contexts/auth-context';
import { ROLE_LABELS, Role } from '../config/permissions';

export interface AgentData {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  avatar_url: string | null;
  created_at: string;
}

type RoleFilter = 'manager' | 'agent';

function getInitials(fullName: string): string {
  return fullName.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase();
}

export default function AgentsPage() {
  const { currentAgent } = useAuth();
  const currentRole = (currentAgent?.role || 'agent') as Role;
  const canManageRole2 = currentRole === 'admin' || currentRole === 'super_admin';
  const canToggleEnabled =
    currentRole === 'admin' || currentRole === 'super_admin' || currentRole === 'manager';

  // Role 2 only sees role=agent tab. Role 1 sees both.
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('agent');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [agents, setAgents] = useState<AgentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchAgents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<AgentData[]>(`/agents?role=${roleFilter}`);
      setAgents(res.data);
    } catch {
      setAgents([]);
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    fetchAgents();
  }, [fetchAgents]);

  const toggleEnabled = useCallback(
    async (agent: AgentData) => {
      if (!canToggleEnabled) return;
      if (agent.id === currentAgent?.id) return;  // can't disable self
      setTogglingId(agent.id);
      try {
        await apiClient.patch(`/agents/${agent.id}/enabled`, { enabled: !agent.is_active });
        setAgents((prev) =>
          prev.map((a) => (a.id === agent.id ? { ...a, is_active: !agent.is_active } : a))
        );
      } catch {
        // ignore
      } finally {
        setTogglingId(null);
      }
    },
    [canToggleEnabled, currentAgent?.id]
  );

  const tabs: RoleFilter[] = canManageRole2 ? ['manager', 'agent'] : ['agent'];

  const pageTitle = useMemo(() => {
    return canManageRole2 ? 'Thành viên' : `Danh sách ${ROLE_LABELS.agent.toLowerCase()}`;
  }, [canManageRole2]);

  return (
    <div className="flex h-full">
      {/* Left panel: agent list with role tabs */}
      <aside className="w-64 flex-shrink-0 bg-white border-r border-gray-100 flex flex-col">
        <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-900">{pageTitle}</h2>
          {canManageRole2 && (
            <button
              onClick={() => setShowInvite(true)}
              className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
              title="Thêm thành viên"
            >
              <UserPlus size={16} />
            </button>
          )}
        </div>

        {/* Role tabs (admin sees both, manager sees agent only) */}
        {tabs.length > 1 && (
          <div className="flex border-b border-gray-100">
            {tabs.map((t) => (
              <button
                key={t}
                onClick={() => {
                  setRoleFilter(t);
                  setSelectedId(null);
                }}
                className={[
                  'flex-1 py-2 text-xs font-medium transition-colors',
                  roleFilter === t
                    ? 'text-blue-700 border-b-2 border-blue-600 bg-blue-50/30'
                    : 'text-gray-500 hover:text-gray-700',
                ].join(' ')}
              >
                {ROLE_LABELS[t]}
              </button>
            ))}
          </div>
        )}

        <nav className="flex-1 overflow-y-auto py-2">
          {loading && <div className="px-4 py-3 text-xs text-gray-400">Đang tải...</div>}
          {!loading && agents.length === 0 && (
            <div className="px-4 py-3 text-xs text-gray-400">Không có nhân viên</div>
          )}

          {!loading &&
            agents.map((agent) => {
              const isSelf = currentAgent?.id === agent.id;
              const initials = getInitials(agent.full_name);
              const isToggling = togglingId === agent.id;
              return (
                <div
                  key={agent.id}
                  className={[
                    'flex items-center gap-2.5 px-4 py-2.5 border-b border-gray-50 transition-colors',
                    selectedId === agent.id ? 'bg-blue-50' : 'hover:bg-gray-50',
                  ].join(' ')}
                >
                  <button
                    onClick={() => setSelectedId(agent.id)}
                    className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
                  >
                    <div className="relative flex-shrink-0">
                      <div
                        className={[
                          'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold',
                          agent.is_active ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-400',
                        ].join(' ')}
                      >
                        {initials}
                      </div>
                      <span
                        className={[
                          'absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-white',
                          agent.is_active ? 'bg-green-400' : 'bg-gray-300',
                        ].join(' ')}
                      />
                    </div>
                    <span
                      className={[
                        'truncate text-sm',
                        agent.is_active ? 'text-gray-700' : 'text-gray-400',
                      ].join(' ')}
                    >
                      {agent.full_name}
                    </span>
                  </button>

                  {canToggleEnabled && !isSelf && (
                    <button
                      onClick={() => toggleEnabled(agent)}
                      disabled={isToggling}
                      className={[
                        'relative inline-flex h-5 w-9 items-center rounded-full transition-colors disabled:opacity-50',
                        agent.is_active ? 'bg-green-500' : 'bg-gray-300',
                      ].join(' ')}
                      title={agent.is_active ? 'Vô hiệu hoá' : 'Kích hoạt'}
                    >
                      <span
                        className={[
                          'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
                          agent.is_active ? 'translate-x-4' : 'translate-x-1',
                        ].join(' ')}
                      />
                    </button>
                  )}
                </div>
              );
            })}
        </nav>
      </aside>

      {/* Center: activity log */}
      <div className="flex-1 bg-gray-50 border-r border-gray-100 overflow-hidden flex flex-col">
        <AgentsActivityLog selectedAgentId={selectedId} />
      </div>

      {/* Right: performance card */}
      <div className="w-72 flex-shrink-0 bg-white overflow-hidden flex flex-col">
        <AgentsPerformanceCard selectedAgentId={selectedId} agents={agents} />
      </div>

      {/* Invite modal (admin only) */}
      {showInvite && canManageRole2 && (
        <AgentsInviteModal
          onClose={() => setShowInvite(false)}
          onCreated={() => fetchAgents()}
        />
      )}
    </div>
  );
}
