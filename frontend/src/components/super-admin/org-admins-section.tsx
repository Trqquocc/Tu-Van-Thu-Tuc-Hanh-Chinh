/**
 * Section showing org admins list with add + reset-password actions.
 * Used inside the organization detail page "Quản trị viên" tab.
 */
import { useState, useEffect, useCallback } from 'react';
import { UserPlus, KeyRound, Loader2 } from 'lucide-react';
import {
  listOrgAdmins,
  createOrgAdmin,
  resetOrgAdminPassword,
  OrgAdmin,
} from '../../api/super-admin-api';
import TempPasswordModal from './temp-password-modal';

interface Props {
  orgId: string;
}

interface TempPwState {
  email: string;
  password: string;
  title: string;
}

export default function OrgAdminsSection({ orgId }: Props) {
  const [admins, setAdmins] = useState<OrgAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addEmail, setAddEmail] = useState('');
  const [addFullName, setAddFullName] = useState('');
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [tempPw, setTempPw] = useState<TempPwState | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);

  const fetchAdmins = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listOrgAdmins(orgId);
      setAdmins(data);
    } catch {
      setAdmins([]);
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!addEmail.trim() || !addFullName.trim()) return;
    setAddLoading(true);
    setAddError(null);
    try {
      const res = await createOrgAdmin(orgId, {
        email: addEmail.trim(),
        full_name: addFullName.trim(),
      });
      setAdmins((prev) => [...prev, res.admin]);
      setTempPw({
        email: res.admin.email,
        password: res.temp_password,
        title: `Đã thêm quản trị viên "${res.admin.full_name}"`,
      });
      setAddEmail('');
      setAddFullName('');
      setShowAddForm(false);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setAddError(msg || 'Thêm thất bại. Vui lòng thử lại.');
    } finally {
      setAddLoading(false);
    }
  }

  async function handleResetPassword(admin: OrgAdmin) {
    if (!window.confirm(`Đặt lại mật khẩu cho "${admin.full_name}" (${admin.email})?`)) return;
    setResettingId(admin.id);
    try {
      const res = await resetOrgAdminPassword(orgId, admin.id);
      setTempPw({
        email: admin.email,
        password: res.temp_password,
        title: `Đã đặt lại mật khẩu cho "${admin.full_name}"`,
      });
    } catch {
      alert('Đặt lại mật khẩu thất bại.');
    } finally {
      setResettingId(null);
    }
  }

  function formatDate(str: string | null): string {
    if (!str) return '—';
    return new Date(str).toLocaleDateString('vi-VN');
  }

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">Danh sách quản trị viên</h3>
        <button
          onClick={() => setShowAddForm((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer"
        >
          <UserPlus size={13} />
          Thêm quản trị viên
        </button>
      </div>

      {/* Add form */}
      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3"
        >
          <p className="text-xs font-semibold text-blue-700">Thêm quản trị viên mới</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Email *</label>
              <input
                type="email"
                value={addEmail}
                onChange={(e) => setAddEmail(e.target.value)}
                placeholder="admin@donvi.vn"
                required
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Họ và tên *</label>
              <input
                type="text"
                value={addFullName}
                onChange={(e) => setAddFullName(e.target.value)}
                placeholder="Nguyễn Văn A"
                required
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 bg-white"
              />
            </div>
          </div>
          {addError && (
            <p className="text-xs text-red-600">{addError}</p>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={addLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer"
            >
              {addLoading && <Loader2 size={12} className="animate-spin" />}
              Thêm
            </button>
            <button
              type="button"
              onClick={() => { setShowAddForm(false); setAddError(null); }}
              className="px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      {/* Admins table */}
      {loading ? (
        <div className="flex items-center justify-center py-8 text-gray-400 text-sm">
          <Loader2 size={18} className="animate-spin mr-2" /> Đang tải...
        </div>
      ) : admins.length === 0 ? (
        <p className="text-sm text-gray-400 py-4 text-center">Chưa có quản trị viên nào.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left text-xs font-medium text-gray-500 pb-2 pr-4">Họ và tên</th>
                <th className="text-left text-xs font-medium text-gray-500 pb-2 pr-4">Email</th>
                <th className="text-left text-xs font-medium text-gray-500 pb-2 pr-4">Đăng nhập cuối</th>
                <th className="text-left text-xs font-medium text-gray-500 pb-2">Trạng thái</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {admins.map((admin) => (
                <tr key={admin.id} className="hover:bg-gray-50 transition-colors">
                  <td className="py-2.5 pr-4 font-medium text-gray-800">{admin.full_name}</td>
                  <td className="py-2.5 pr-4 text-gray-600">{admin.email}</td>
                  <td className="py-2.5 pr-4 text-gray-500">{formatDate(admin.last_login_at)}</td>
                  <td className="py-2.5">
                    <span
                      className={[
                        'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium',
                        admin.is_active
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-500',
                      ].join(' ')}
                    >
                      {admin.is_active ? 'Hoạt động' : 'Vô hiệu'}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      onClick={() => handleResetPassword(admin)}
                      disabled={resettingId === admin.id}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs text-orange-600 hover:bg-orange-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {resettingId === admin.id
                        ? <Loader2 size={12} className="animate-spin" />
                        : <KeyRound size={12} />
                      }
                      Đổi mật khẩu
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Temp password modal */}
      {tempPw && (
        <TempPasswordModal
          email={tempPw.email}
          tempPassword={tempPw.password}
          title={tempPw.title}
          onClose={() => setTempPw(null)}
        />
      )}
    </div>
  );
}
