import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight } from 'lucide-react';
import apiClient from '../api/api-client';
import { Agent } from '../types';

interface AgentWithCount extends Agent {
  active_conversations: number;
}

/** Derive initials from full name (last 2 words) */
function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .slice(-2)
    .join('')
    .toUpperCase();
}

export default function SidebarAssigneeSection() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const [agents, setAgents] = useState<AgentWithCount[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function fetchAgentsWithCounts() {
      try {
        const agentsRes = await apiClient.get<Agent[]>('/agents');
        const agentList = agentsRes.data;

        // Fetch active conversation counts for each agent in parallel
        const withCounts = await Promise.all(
          agentList.map(async (agent) => {
            try {
              const convRes = await apiClient.get<{ items: { status: string }[] }>(
                `/agents/${agent.id}/conversations?status=agent&limit=100`
              );
              const activeCount = (convRes.data.items ?? []).filter(
                (c) => c.status === 'agent'
              ).length;
              return { ...agent, active_conversations: activeCount };
            } catch {
              return { ...agent, active_conversations: 0 };
            }
          })
        );

        if (!cancelled) {
          setAgents(withCounts);
        }
      } catch {
        // Silently ignore — section just stays empty
      }
    }

    fetchAgentsWithCounts();
    return () => {
      cancelled = true;
    };
  }, []);

  if (agents.length === 0) return null;

  return (
    <div className="mb-4">
      {/* Section header */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-3 mb-1.5"
      >
        <p className="text-[10px] font-semibold text-white/30 uppercase tracking-wider">
          Nhân viên trực tuyến
        </p>
        {open ? (
          <ChevronDown size={12} className="text-white/30" />
        ) : (
          <ChevronRight size={12} className="text-white/30" />
        )}
      </button>

      {/* Agent list */}
      {open && (
        <div className="space-y-0.5">
          {agents.map((agent) => (
            <button
              key={agent.id}
              onClick={() => navigate(`/inbox?assignee=${agent.id}`)}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors text-white/60 hover:bg-white/10 hover:text-white"
            >
              {/* Avatar */}
              <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0">
                {getInitials(agent.full_name)}
              </div>
              {/* Name */}
              <span className="flex-1 text-left truncate text-[11px]">{agent.full_name}</span>
              {/* Conversation count badge */}
              {agent.active_conversations > 0 && (
                <span className="text-[10px] bg-blue-700 text-white rounded-full px-1.5 py-0.5 font-semibold flex-shrink-0">
                  {agent.active_conversations}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
