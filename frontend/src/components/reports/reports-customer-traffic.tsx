// Customer traffic report: line charts + pie/bar charts
import { useState, useEffect } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, Legend,
} from 'recharts';
import apiClient from '../../api/api-client';

type TimeRange = '7' | '30' | '60' | '90';

interface TrafficPoint {
  date: string;
  total: number;
  leads: number;
  customers: number;
  guests: number;
}

interface DistributionItem {
  name: string;
  value: number;
}

interface DistributionData {
  by_country: DistributionItem[];
  by_channel: DistributionItem[];
}

const TIME_OPTIONS: { label: string; value: TimeRange }[] = [
  { label: '7 ngày', value: '7' },
  { label: '30 ngày', value: '30' },
  { label: '60 ngày', value: '60' },
  { label: '90 ngày', value: '90' },
];

const PIE_COLORS = ['#2563EB', '#06B6D4', '#10B981', '#F59E0B', '#6B7280'];

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-sm font-semibold text-gray-700 mb-3">{children}</h3>;
}

export default function ReportsCustomerTraffic() {
  const [range, setRange] = useState<TimeRange>('30');
  const [trafficData, setTrafficData] = useState<TrafficPoint[]>([]);
  const [distribution, setDistribution] = useState<DistributionData>({ by_country: [], by_channel: [] });
  const [loadingTraffic, setLoadingTraffic] = useState(false);
  const [loadingDist, setLoadingDist] = useState(false);

  // Fetch traffic data when range changes
  useEffect(() => {
    setLoadingTraffic(true);
    apiClient
      .get<TrafficPoint[]>(`/reports/customer-traffic?days=${range}`)
      .then((res) => setTrafficData(res.data))
      .catch(() => setTrafficData([]))
      .finally(() => setLoadingTraffic(false));
  }, [range]);

  // Fetch distribution data once on mount
  useEffect(() => {
    setLoadingDist(true);
    apiClient
      .get<DistributionData>('/reports/customer-distribution')
      .then((res) => setDistribution(res.data))
      .catch(() => setDistribution({ by_country: [], by_channel: [] }))
      .finally(() => setLoadingDist(false));
  }, []);

  const tickInterval = Number(range) <= 7 ? 0 : Math.floor(Number(range) / 7);

  return (
    <div className="space-y-8 p-6">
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
      {loadingTraffic ? (
        <div className="flex items-center justify-center h-40 text-sm text-gray-400">Đang tải...</div>
      ) : (
        <div className="grid grid-cols-2 gap-6">
          {[
            { key: 'total', label: 'Tổng khách hàng', color: '#10B981' },
            { key: 'leads', label: 'Khách tiềm năng', color: '#06B6D4' },
            { key: 'customers', label: 'Khách hàng', color: '#2563EB' },
            { key: 'guests', label: 'Khách vãng lai', color: '#F59E0B' },
          ].map(({ key, label, color }) => (
            <div key={key} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <SectionTitle>{label}</SectionTitle>
              {trafficData.length === 0 ? (
                <div className="flex items-center justify-center h-40 text-xs text-gray-400">Chưa có dữ liệu</div>
              ) : (
                <ResponsiveContainer width="100%" height={160}>
                  <LineChart data={trafficData} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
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

      {/* Distribution charts */}
      {loadingDist ? (
        <div className="flex items-center justify-center h-40 text-sm text-gray-400">Đang tải...</div>
      ) : (
        <div className="grid grid-cols-2 gap-6">
          {[
            { data: distribution.by_country, label: 'Theo quốc gia' },
            { data: distribution.by_channel, label: 'Theo kênh' },
          ].map(({ data: chartData, label }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <SectionTitle>{label}</SectionTitle>
              {chartData.length === 0 ? (
                <div className="flex items-center justify-center h-40 text-xs text-gray-400">Chưa có dữ liệu</div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60}>
                      {chartData.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: 11 }} />
                    <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Channel bar chart */}
      {!loadingDist && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <SectionTitle>Khách hàng theo kênh (biểu đồ cột)</SectionTitle>
          {distribution.by_channel.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-xs text-gray-400">Chưa có dữ liệu</div>
          ) : (
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={distribution.by_channel} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="value" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </div>
  );
}
