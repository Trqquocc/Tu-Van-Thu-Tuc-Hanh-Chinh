// Settings members tab: list agents from GET /api/agents, show role/status/email, invite modal
import { useState, useEffect } from 'react';
import { UserPlus } from 'lucide-react';
import apiClient from '../../api/api-client';
import AgentsInviteModal from '../agents/agents-invite-modal';

interface Member {
  id: string;
  full_name: string;
  email: string;
  role: string;
  created_at?: string;
  status?: string;
}

const ROLE_LABELS: Record<string, string> = {
  owner: 'Chủ sở hữu',
  admin: 'Quản trị viên',
  agent: 'Nhân viên',
};

const ROLE_COLORS: Record<string, string> = {
  owner: 'bg-blue-100 text-blue-700',
  admin: 'bg-blue-100 text-blue-700',
  agent: 'bg-gray-100 text-gray-600',
};

function fmtDate(iso?: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('vi-VN');
}

export default function SettingsMembersTab() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function fetchAgents() {
      setLoading(true);
      try {
        const res = await apiClient.get<Member[]>('/agents');
        if (!cancelled) setMembers(res.data);
      } catch {
        // leave empty – error state shown below
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchAgents();
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-gray-900">Thành viên</h2>
        <button
          onClick={() => setShowInvite(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
        >
          <UserPlus size={14} />
          Mời thành viên
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="px-5 py-8 text-center text-sm text-gray-400">Đang tải...</div>
        ) : members.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-gray-400">Chưa có thành viên nào.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tên</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Vai trò</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Ngày tham gia</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-3">
                    <div className="font-medium text-gray-800">{m.full_name}</div>
                    <div className="text-xs text-gray-400">{m.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${ROLE_COLORS[m.role] ?? 'bg-gray-100 text-gray-600'}`}>
                      {ROLE_LABELS[m.role] ?? m.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{fmtDate(m.created_at)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                      m.status === 'suspended' ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-700'
                    }`}>
                      {m.status === 'suspended' ? 'Tạm ngưng' : 'Hoạt động'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showInvite && <AgentsInviteModal onClose={() => setShowInvite(false)} />}
    </div>
  );
}
