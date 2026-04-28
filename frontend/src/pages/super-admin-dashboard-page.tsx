/**
 * Super-admin system dashboard: stat cards + top-5 orgs by conversation count.
 */
import { useEffect, useState } from 'react';
import { Building2, Users, MessageSquare, Activity, Loader2 } from 'lucide-react';
import { getDashboard, DashboardStats } from '../api/super-admin-api';

interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
}

function StatCard({ label, value, icon: Icon, color }: StatCardProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex items-center gap-4">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon size={20} strokeWidth={1.8} className="text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value.toLocaleString('vi-VN')}</p>
        <p className="text-xs text-gray-500 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

export default function SuperAdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    getDashboard()
      .then(setStats)
      .catch(() => setError('Không tải được dữ liệu dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">Dashboard hệ thống</h1>
        <p className="text-sm text-gray-500 mt-0.5">Tổng quan toàn bộ các đơn vị trên hệ thống.</p>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-20 text-gray-400 gap-2">
          <Loader2 size={20} className="animate-spin" />
          <span className="text-sm">Đang tải...</span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {stats && (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Tổng đơn vị"
              value={stats.total_organizations}
              icon={Building2}
              color="bg-blue-500"
            />
            <StatCard
              label="Đơn vị hoạt động"
              value={stats.active_organizations}
              icon={Activity}
              color="bg-emerald-500"
            />
            <StatCard
              label="Tổng nhân viên"
              value={stats.total_agents}
              icon={Users}
              color="bg-violet-500"
            />
            <StatCard
              label="Conversations 30 ngày"
              value={stats.conversations_last_30d}
              icon={MessageSquare}
              color="bg-orange-500"
            />
          </div>

          {/* Top orgs table */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="text-sm font-semibold text-gray-800">Top 5 đơn vị theo hội thoại</h2>
            </div>
            {stats.top_organizations.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">Chưa có dữ liệu.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left text-xs font-medium text-gray-500 px-5 py-2.5">#</th>
                    <th className="text-left text-xs font-medium text-gray-500 px-5 py-2.5">Tên đơn vị</th>
                    <th className="text-left text-xs font-medium text-gray-500 px-5 py-2.5">Slug</th>
                    <th className="text-right text-xs font-medium text-gray-500 px-5 py-2.5">Nhân viên</th>
                    <th className="text-right text-xs font-medium text-gray-500 px-5 py-2.5">Conversations</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {stats.top_organizations.map((org, idx) => (
                    <tr key={org.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3 text-gray-400 font-mono text-xs">{idx + 1}</td>
                      <td className="px-5 py-3 font-medium text-gray-800">{org.name}</td>
                      <td className="px-5 py-3 text-gray-500 font-mono text-xs">{org.slug}</td>
                      <td className="px-5 py-3 text-right text-gray-700">
                        {org.agent_count.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-blue-600">
                        {org.conversation_count.toLocaleString('vi-VN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
