// Agent activity log timeline: shows latest agent actions fetched from API
import { useEffect, useState } from 'react';
import apiClient from '../../api/api-client';

interface Props {
  selectedAgentId: string | null;
}

interface ActivityItem {
  id: string;
  agent_id: string;
  agent_name: string;
  customer: string;
  snippet: string;
  timestamp: string; // ISO string
}

function getInitials(name: string): string {
  return name.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase();
}

function AgentInitials({ name }: { name: string }) {
  return (
    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-bold flex-shrink-0">
      {getInitials(name)}
    </div>
  );
}

/** Returns a Vietnamese relative time string from an ISO timestamp. */
function formatRelativeTime(isoString: string): string {
  const diffMs = Date.now() - new Date(isoString).getTime();
  if (isNaN(diffMs)) return isoString;

  const diffSeconds = Math.floor(diffMs / 1000);
  if (diffSeconds < 60) return `${diffSeconds} giây trước`;

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} ngày trước`;

  const diffMonths = Math.floor(diffDays / 30);
  return `${diffMonths} tháng trước`;
}

export default function AgentsActivityLog({ selectedAgentId }: Props) {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch-on-click: only load when a specific agent is selected.
  useEffect(() => {
    if (!selectedAgentId) {
      setActivities([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    apiClient
      .get<ActivityItem[]>('/agents/activity-log', { params: { agent_id: selectedAgentId } })
      .then((res: { data: ActivityItem[] }) => {
        if (!cancelled) setActivities(res.data);
      })
      .catch(() => {
        if (!cancelled) setActivities([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [selectedAgentId]);

  return (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-gray-100 bg-white">
        <h2 className="text-sm font-semibold text-gray-800">Hoạt động gần đây</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-1">
        {!selectedAgentId && (
          <div className="flex items-center justify-center h-40 text-sm text-gray-400">
            Chọn nhân viên để xem hoạt động
          </div>
        )}

        {selectedAgentId && loading && (
          <div className="flex items-center justify-center h-40 text-sm text-gray-400">
            Đang tải...
          </div>
        )}

        {selectedAgentId && !loading && activities.length === 0 && (
          <div className="flex items-center justify-center h-40 text-sm text-gray-400">
            Không có hoạt động nào
          </div>
        )}

        {!loading && activities.map((activity, idx) => (
          <div key={activity.id} className="flex gap-3 relative">
            {/* Timeline line */}
            {idx < activities.length - 1 && (
              <div className="absolute left-4 top-8 bottom-0 w-px bg-gray-100" />
            )}

            <AgentInitials name={activity.agent_name} />

            <div className="flex-1 bg-white rounded-xl border border-gray-100 shadow-sm p-3 mb-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-gray-800">{activity.agent_name}</span>
                <span className="text-xs text-gray-400">{formatRelativeTime(activity.timestamp)}</span>
              </div>
              <p className="text-xs text-gray-500 mb-1.5">
                đã phản hồi{' '}
                <span className="font-medium text-gray-700">{activity.customer}</span>
              </p>
              <p className="text-xs text-gray-600 bg-gray-50 rounded-lg px-3 py-2 line-clamp-2 leading-relaxed">
                "{activity.snippet}"
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
