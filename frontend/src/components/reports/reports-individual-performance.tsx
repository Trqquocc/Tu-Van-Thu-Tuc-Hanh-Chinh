// Individual (You) performance report: 6 KPI cards
import { useState, useEffect } from 'react';
import apiClient from '../../api/api-client';

interface AgentData {
  id: number;
  name: string;
  replies: number;
  participated: number;
  closed: number;
  median_first_response_seconds: number | null;
  median_response_seconds: number | null;
  median_close_seconds: number | null;
}

interface IndividualPerformanceData {
  median_first_response_seconds: number | null;
  median_response_seconds: number | null;
  median_close_seconds: number | null;
  agent: AgentData | null;
}

function formatSeconds(seconds: number | null): string {
  if (seconds === null) return '—';
  if (seconds < 60) return `${seconds} giây`;
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return sec > 0 ? `${min} phút ${sec} giây` : `${min} phút`;
}

interface KpiCardProps {
  label: string;
  value: string | number;
  accent?: boolean;
}

function KpiCard({ label, value, accent }: KpiCardProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col gap-1">
      <span className={['text-3xl font-bold', accent ? 'text-blue-600' : 'text-gray-900'].join(' ')}>
        {value}
      </span>
      <span className="text-sm text-gray-500 mt-1">{label}</span>
    </div>
  );
}

export default function ReportsIndividualPerformance() {
  const [data, setData] = useState<IndividualPerformanceData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get<IndividualPerformanceData>('/reports/individual-performance?days=30')
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40 text-sm text-gray-400 p-6">
        Đang tải...
      </div>
    );
  }

  if (!data || !data.agent) {
    return (
      <div className="flex items-center justify-center h-40 text-sm text-gray-400 p-6">
        Chưa có dữ liệu
      </div>
    );
  }

  const { agent } = data;
  // Avatar initial: last word of name
  const initial = agent.name.split(' ').slice(-1)[0][0] ?? 'A';

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-sm font-bold">
          {initial}
        </div>
        <div>
          <div className="text-sm font-semibold text-gray-800">{agent.name}</div>
          <div className="text-xs text-gray-400">Hiệu suất cá nhân trong khoảng thời gian đã chọn</div>
        </div>
      </div>

      {/* Top row: count metrics */}
      <div className="grid grid-cols-3 gap-4">
        <KpiCard label="Số lần phản hồi" value={agent.replies} accent />
        <KpiCard label="Hội thoại đã tham gia" value={agent.participated} accent />
        <KpiCard label="Hội thoại đã đóng" value={agent.closed} accent />
      </div>

      {/* Bottom row: time metrics */}
      <div className="grid grid-cols-3 gap-4">
        <KpiCard
          label="Thời gian phản hồi đầu tiên (trung vị)"
          value={formatSeconds(data.median_first_response_seconds)}
        />
        <KpiCard
          label="Thời gian phản hồi (trung vị)"
          value={formatSeconds(data.median_response_seconds)}
        />
        <KpiCard
          label="Thời gian đóng hội thoại (trung vị)"
          value={formatSeconds(data.median_close_seconds)}
        />
      </div>
    </div>
  );
}
