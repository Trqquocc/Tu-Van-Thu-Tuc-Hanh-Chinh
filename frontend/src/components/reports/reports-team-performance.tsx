// Team performance report: KPI cards + agent table
import { useState, useEffect } from 'react';
import apiClient from '../../api/api-client';

interface AgentPerformance {
  id: number;
  name: string;
  replies: number;
  participated: number;
  closed: number;
  median_first_response_seconds: number | null;
  median_response_seconds: number | null;
  median_close_seconds: number | null;
}

/** Anonymous row returned when `anonymous: true` — see backend reports.team_performance. */
interface AnonymousRow {
  rank: number;
  is_self: boolean;
  stats: {
    replies: number;
    participated: number;
    closed: number;
    median_first_response_seconds: number | null;
    median_response_seconds: number | null;
    median_close_seconds: number | null;
  };
}

interface TeamPerformanceData {
  median_first_response_seconds: number | null;
  median_response_seconds: number | null;
  median_close_seconds: number | null;
  agents: AgentPerformance[] | AnonymousRow[];
  anonymous?: boolean;
}

function formatSeconds(seconds: number | null): string {
  if (seconds === null) return '—';
  if (seconds < 60) return `${seconds} giây`;
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return sec > 0 ? `${min} phút ${sec} giây` : `${min} phút`;
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex flex-col gap-1">
      <span className="text-2xl font-bold text-gray-900">{value}</span>
      <span className="text-sm text-gray-500">{label}</span>
    </div>
  );
}

export default function ReportsTeamPerformance() {
  const [data, setData] = useState<TeamPerformanceData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get<TeamPerformanceData>('/reports/team-performance?days=30')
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

  if (!data) {
    return (
      <div className="flex items-center justify-center h-40 text-sm text-gray-400 p-6">
        Chưa có dữ liệu
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* KPI cards */}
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

      {/* Agent table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-700">Hiệu suất theo nhân viên</h3>
          {data.anonymous && (
            <span className="text-[11px] text-amber-600">
              Chế độ ẩn danh — chỉ hiển thị thứ hạng
            </span>
          )}
        </div>
        {data.agents.length === 0 ? (
          <div className="flex items-center justify-center h-24 text-xs text-gray-400">
            Chưa có dữ liệu
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-left">
                  <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {data.anonymous ? 'Hạng' : 'Nhân viên'}
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Phản hồi</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tham gia</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Đã đóng</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">PH đầu tiên</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Phản hồi</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Thời gian đóng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.anonymous
                  ? (data.agents as AnonymousRow[]).map((row) => (
                      <tr
                        key={row.rank}
                        className={row.is_self ? 'bg-blue-50 font-medium' : 'hover:bg-gray-50 transition-colors'}
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-gray-700 text-xs font-bold flex-shrink-0">
                              #{row.rank}
                            </div>
                            <span className="text-gray-700">{row.is_self ? 'Bạn' : 'Ẩn danh'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-700">{row.stats.replies}</td>
                        <td className="px-4 py-3 text-gray-700">{row.stats.participated}</td>
                        <td className="px-4 py-3 text-gray-700">{row.stats.closed}</td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{formatSeconds(row.stats.median_first_response_seconds)}</td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{formatSeconds(row.stats.median_response_seconds)}</td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{formatSeconds(row.stats.median_close_seconds)}</td>
                      </tr>
                    ))
                  : (data.agents as AgentPerformance[]).map((agent) => (
                      <tr key={agent.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-bold flex-shrink-0">
                              {agent.name.split(' ').slice(-1)[0][0]}
                            </div>
                            <span className="font-medium text-gray-800">{agent.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-700">{agent.replies}</td>
                        <td className="px-4 py-3 text-gray-700">{agent.participated}</td>
                        <td className="px-4 py-3 text-gray-700">{agent.closed}</td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{formatSeconds(agent.median_first_response_seconds)}</td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{formatSeconds(agent.median_response_seconds)}</td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{formatSeconds(agent.median_close_seconds)}</td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
