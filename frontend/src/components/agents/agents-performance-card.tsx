// Agent performance KPI card: fetches per-agent stats from API
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import apiClient from '../../api/api-client';
import type { AgentData } from '../../pages/agents-page';

interface Props {
  selectedAgentId: string | null;
  agents: AgentData[];
}

interface AgentStats {
  replies: number;
  participated: number;
  closed: number;
}

function KpiRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
      <span className="text-xs text-gray-500">{label}</span>
      <span className="text-sm font-semibold text-gray-800">{value}</span>
    </div>
  );
}

function getInitials(fullName: string): string {
  return fullName.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase();
}

export default function AgentsPerformanceCard({ selectedAgentId, agents }: Props) {
  const [stats, setStats] = useState<AgentStats | null>(null);
  const [loading, setLoading] = useState(false);

  const agent = selectedAgentId
    ? agents.find((a) => a.id === selectedAgentId) ?? null
    : null;

  useEffect(() => {
    if (!selectedAgentId) {
      setStats(null);
      return;
    }

    let cancelled = false;
    setLoading(true);

    apiClient
      .get<AgentStats>(`/agents/${selectedAgentId}/stats`)
      .then((res: { data: AgentStats }) => {
        if (!cancelled) setStats(res.data);
      })
      .catch(() => {
        if (!cancelled) setStats(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [selectedAgentId]);

  if (!agent) {
    return (
      <div className="flex flex-col h-full">
        <div className="px-5 py-4 border-b border-gray-100 bg-white">
          <h2 className="text-sm font-semibold text-gray-800">Hiệu suất</h2>
        </div>
        <div className="flex-1 flex items-center justify-center text-sm text-gray-400 p-6 text-center">
          Chọn một nhân viên để xem hiệu suất
        </div>
      </div>
    );
  }

  const initials = getInitials(agent.full_name);

  return (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-gray-100 bg-white">
        <h2 className="text-sm font-semibold text-gray-800">Hiệu suất</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* Agent info */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-base font-bold">
            {initials}
          </div>
          <div>
            <div className="text-sm font-semibold text-gray-900">{agent.full_name}</div>
            <div className="text-xs text-gray-400">{agent.email}</div>
            <span className={[
              'inline-block mt-1 text-xs px-2 py-0.5 rounded-full font-medium',
              agent.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500',
            ].join(' ')}>
              {agent.is_active ? 'Hoạt động' : 'Không hoạt động'}
            </span>
          </div>
        </div>

        {/* KPIs */}
        {loading && (
          <div className="text-xs text-gray-400 text-center py-4">Đang tải...</div>
        )}

        {!loading && stats && (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-4 py-1">
            <KpiRow label="Số lần phản hồi" value={stats.replies} />
            <KpiRow label="Hội thoại đã tham gia" value={stats.participated} />
            <KpiRow label="Hội thoại đã đóng" value={stats.closed} />
          </div>
        )}

        {!loading && !stats && (
          <div className="text-xs text-gray-400 text-center py-4">
            Không thể tải dữ liệu hiệu suất
          </div>
        )}

        {/* View report link */}
        <Link
          to="/reports"
          className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium"
        >
          <ExternalLink size={14} />
          Xem báo cáo chi tiết
        </Link>
      </div>
    </div>
  );
}
