// Settings members tab: list agents from GET /api/agents, admin actions for role/status management
import { useState, useEffect, useCallback } from 'react';
import { UserPlus } from 'lucide-react';
import apiClient from '../../api/api-client';
import { useAuth } from '../../contexts/auth-context';
import AgentsInviteModal from '../agents/agents-invite-modal';
import SettingsMemberActions from './settings-member-actions';

interface Member {
  id: string;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at?: string;
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Quản trị viên',
  manager: 'Quản lý',
  agent: 'Nhân viên',
};

const ROLE_COLORS: Record<string, string> = {
  admin: 'bg-blue-100 text-blue-700',
  manager: 'bg-amber-100 text-amber-700',
  agent: 'bg-gray-100 text-gray-600',
};

type RoleTab = 'manager' | 'agent';

function fmtDate(iso?: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('vi-VN');
}

export default function SettingsMembersTab() {
  const { currentAgent } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);

  const isAdmin = currentAgent?.role === 'admin' || currentAgent?.role === 'super_admin';
  const isManager = currentAgent?.role === 'manager';
  // Role 1 sees both tabs [Quản lý | Nhân viên]; Role 2 only sees [Nhân viên]
  const tabs: RoleTab[] = isAdmin ? ['manager', 'agent'] : ['agent'];
  const [activeTab, setActiveTab] = useState<RoleTab>('agent');

  const fetchAgents = useCallback(async () => {
    setLoading(true);
    try {
      // Role filter — manager backend also auto-restricts to agents
      const url = isManager ? '/agents?role=agent' : `/agents?role=${activeTab}`;
      const res = await apiClient.get<Member[]>(url);
      setMembers(res.data);
    } catch {
      // leave empty
    } finally {
      setLoading(false);
    }
  }, [activeTab, isManager]);

  useEffect(() => { fetchAgents(); }, [fetchAgents]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-gray-900">Thành viên</h2>
        {isAdmin && (
          <button
            onClick={() => setShowInvite(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <UserPlus size={14} />
            Thêm thành viên
          </button>
        )}
      </div>

      {/* Role tabs — only when user can see more than one role */}
      {tabs.length > 1 && (
        <div className="flex gap-4 border-b border-gray-100">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={[
                'px-3 py-2 text-sm transition-colors border-b-2 -mb-px',
                activeTab === t
                  ? 'text-blue-700 font-medium border-blue-600'
                  : 'text-gray-500 hover:text-gray-700 border-transparent',
              ].join(' ')}
            >
              {ROLE_LABELS[t]}
            </button>
          ))}
        </div>
      )}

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
                {isAdmin && (
                  <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Hành động</th>
                )}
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
                      m.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
                    }`}>
                      {m.is_active ? 'Hoạt động' : 'Vô hiệu hóa'}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <SettingsMemberActions
                        member={m}
                        currentAgentId={currentAgent!.id}
                        onUpdated={fetchAgents}
                      />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showInvite && (
        <AgentsInviteModal
          onClose={() => setShowInvite(false)}
          onCreated={fetchAgents}
        />
      )}
    </div>
  );
}
