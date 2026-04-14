// Conversations traffic report: line charts + heatmap
import { useState, useEffect } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import apiClient from '../../api/api-client';

type TimeRange = '7' | '30' | '60' | '90';

interface ConversationPoint {
  date: string;
  conversations: number;
  open: number;
  participated: number;
  closed: number;
}

interface HeatmapRow {
  day: string;
  hours: number[];
}

const TIME_OPTIONS: { label: string; value: TimeRange }[] = [
  { label: '7 ngày', value: '7' },
  { label: '30 ngày', value: '30' },
  { label: '60 ngày', value: '60' },
  { label: '90 ngày', value: '90' },
];

const HOURS = Array.from({ length: 24 }, (_, i) => `${i}h`);

function getHeatColor(value: number, max: number): string {
  if (max === 0) return 'rgb(255,255,255)';
  const ratio = value / max;
  const r = Math.round(255 - ratio * (255 - 124));
  const g = Math.round(255 - ratio * (255 - 58));
  const b = Math.round(255 - ratio * (255 - 237));
  return `rgb(${r},${g},${b})`;
}

function HeatmapChart({ data, loading }: { data: HeatmapRow[]; loading: boolean }) {
  const [tooltip, setTooltip] = useState<{ day: string; hour: string; value: number; x: number; y: number } | null>(null);
  const allValues = data.flatMap((d) => d.hours);
  const max = allValues.length > 0 ? Math.max(...allValues) : 0;

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mt-6 flex items-center justify-center h-32 text-sm text-gray-400">
        Đang tải...
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mt-6">
      <h3 className="text-sm font-semibold text-gray-700 mb-4">Phân bố hội thoại theo giờ và ngày</h3>
      {data.length === 0 ? (
        <div className="flex items-center justify-center h-24 text-xs text-gray-400">Chưa có dữ liệu</div>
      ) : (
        <div className="overflow-x-auto relative">
          <table className="text-xs border-separate border-spacing-0.5">
            <thead>
              <tr>
                <th className="w-16 text-gray-400 font-normal text-right pr-2"></th>
                {HOURS.map((h) => (
                  <th key={h} className="w-6 text-gray-400 font-normal text-center">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.day}>
                  <td className="text-gray-500 text-right pr-2 whitespace-nowrap">{row.day}</td>
                  {row.hours.map((val, hi) => (
                    <td
                      key={hi}
                      className="w-6 h-6 rounded cursor-pointer"
                      style={{ backgroundColor: getHeatColor(val, max) }}
                      onMouseEnter={(e) => {
                        const rect = (e.target as HTMLElement).getBoundingClientRect();
                        setTooltip({ day: row.day, hour: HOURS[hi], value: val, x: rect.left, y: rect.top });
                      }}
                      onMouseLeave={() => setTooltip(null)}
                    />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          {/* Tooltip */}
          {tooltip && (
            <div
              className="fixed z-50 bg-gray-900 text-white text-xs rounded px-2 py-1 pointer-events-none"
              style={{ left: tooltip.x + 8, top: tooltip.y - 30 }}
            >
              {tooltip.day} {tooltip.hour}: <strong>{tooltip.value}</strong> hội thoại
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      {data.length > 0 && (
        <div className="flex items-center gap-2 mt-3">
          <span className="text-xs text-gray-400">Ít</span>
          <div className="flex gap-0.5">
            {[0, 0.2, 0.4, 0.6, 0.8, 1].map((r, i) => (
              <div key={i} className="w-5 h-3 rounded-sm" style={{ backgroundColor: getHeatColor(r * max, max) }} />
            ))}
          </div>
          <span className="text-xs text-gray-400">Nhiều</span>
        </div>
      )}
    </div>
  );
}

export default function ReportsConversations() {
  const [range, setRange] = useState<TimeRange>('30');
  const [convData, setConvData] = useState<ConversationPoint[]>([]);
  const [heatmapData, setHeatmapData] = useState<HeatmapRow[]>([]);
  const [loadingConv, setLoadingConv] = useState(false);
  const [loadingHeatmap, setLoadingHeatmap] = useState(false);

  // Fetch conversations data when range changes
  useEffect(() => {
    setLoadingConv(true);
    apiClient
      .get<ConversationPoint[]>(`/reports/conversations?days=${range}`)
      .then((res) => setConvData(res.data))
      .catch(() => setConvData([]))
      .finally(() => setLoadingConv(false));
  }, [range]);

  // Fetch heatmap data once on mount
  useEffect(() => {
    setLoadingHeatmap(true);
    apiClient
      .get<HeatmapRow[]>('/reports/conversations-heatmap')
      .then((res) => setHeatmapData(res.data))
      .catch(() => setHeatmapData([]))
      .finally(() => setLoadingHeatmap(false));
  }, []);

  const tickInterval = Number(range) <= 7 ? 0 : Math.floor(Number(range) / 7);

  return (
    <div className="space-y-6 p-6">
      {/* Time filter */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-500 mr-2">Khoảng thời gian:</span>
        {TIME_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setRange(opt.value)}
            className={[
              'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
              range === opt.value
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50',
            ].join(' ')}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Line charts */}
      {loadingConv ? (
        <div className="flex items-center justify-center h-40 text-sm text-gray-400">Đang tải...</div>
      ) : (
        <div className="grid grid-cols-2 gap-6">
          {[
            { key: 'conversations', label: 'Tổng hội thoại', color: '#2563EB' },
            { key: 'open', label: 'Hội thoại đang mở', color: '#10B981' },
            { key: 'participated', label: 'Đã tham gia', color: '#3B82F6' },
            { key: 'closed', label: 'Đã đóng', color: '#6B7280' },
          ].map(({ key, label, color }) => (
            <div key={key} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">{label}</h3>
              {convData.length === 0 ? (
                <div className="flex items-center justify-center h-40 text-xs text-gray-400">Chưa có dữ liệu</div>
              ) : (
                <ResponsiveContainer width="100%" height={160}>
                  <LineChart data={convData} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={tickInterval} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey={key} stroke={color} strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          ))}
        </div>
      )}

      <HeatmapChart data={heatmapData} loading={loadingHeatmap} />
    </div>
  );
}
