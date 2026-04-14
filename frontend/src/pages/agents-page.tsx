// Agents page: left agent list + center activity log + right performance card
import { useState, useEffect } from 'react';
import { UserPlus } from 'lucide-react';
import apiClient from '../api/api-client';
import AgentsActivityLog from '../components/agents/agents-activity-log';
import AgentsPerformanceCard from '../components/agents/agents-performance-card';
import AgentsInviteModal from '../components/agents/agents-invite-modal';

export interface AgentData {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  avatar_url: string | null;
  created_at: string;
}

function getInitials(fullName: string): string {
  return fullName.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase();
}

export default function AgentsPage() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [agents, setAgents] = useState<AgentData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiClient
      .get<AgentData[]>('/agents')
      .then((res: { data: AgentData[] }) => {
        if (!cancelled) setAgents(res.data);
      })
      .catch(() => {
        // silently degrade — empty list shown
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="flex h-full">
      {/* Left panel: agent list */}
      <aside className="w-56 flex-shrink-0 bg-white border-r border-gray-100 flex flex-col">
        <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-900">Nhân viên</h2>
          <button
            onClick={() => setShowInvite(true)}
            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
            title="Mời thành viên"
          >
            <UserPlus size={16} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-2">
          {/* "All" option */}
          <button
            onClick={() => setSelectedId(null)}
            className={[
              'w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors',
              selectedId === null
                ? 'bg-blue-50 text-blue-700 font-medium'
                : 'text-gray-600 hover:bg-gray-50',
            ].join(' ')}
          >
            <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-xs font-bold flex-shrink-0">
              T
            </div>
            <span>Tất cả</span>
          </button>

          {loading && (
            <div className="px-4 py-3 text-xs text-gray-400">Đang tải...</div>
          )}

          {!loading && agents.map((agent) => {
            const initials = getInitials(agent.full_name);
            return (
              <button
                key={agent.id}
                onClick={() => setSelectedId(agent.id)}
                className={[
                  'w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors',
                  selectedId === agent.id
                    ? 'bg-blue-50 text-blue-700 font-medium'
                    : 'text-gray-600 hover:bg-gray-50',
                ].join(' ')}
              >
                <div className="relative flex-shrink-0">
                  <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-bold">
                    {initials}
                  </div>
                  {/* Active status dot */}
                  <span className={[
                    'absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-white',
                    agent.is_active ? 'bg-green-400' : 'bg-gray-300',
                  ].join(' ')} />
                </div>
                <span className="truncate">{agent.full_name}</span>
              </button>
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

      {/* Invite modal */}
      {showInvite && (
        <AgentsInviteModal
          onClose={() => setShowInvite(false)}
          onCreated={() => {
            apiClient.get<AgentData[]>('/agents').then((res) => setAgents(res.data));
          }}
        />
      )}
    </div>
  );
}
