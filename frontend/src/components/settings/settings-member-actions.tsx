// Admin actions for a single member row: role change, toggle active, reset password, delete
import { useState } from 'react';
import { KeyRound, Power, Trash2 } from 'lucide-react';
import apiClient from '../../api/api-client';

interface Member {
  id: string;
  full_name: string;
  role: string;
  is_active: boolean;
}

interface Props {
  member: Member;
  currentAgentId: string;
  onUpdated: () => void;
}

export default function SettingsMemberActions({ member, currentAgentId, onUpdated }: Props) {
  const [changingRole, setChangingRole] = useState(false);
  const [showResetPw, setShowResetPw] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');

  const isSelf = member.id === currentAgentId;

  async function handleRoleChange(newRole: string) {
    if (newRole === member.role) return;
    setChangingRole(true);
    setError('');
    try {
      await apiClient.patch(`/agents/${member.id}/role`, { role: newRole });
      onUpdated();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Lỗi đổi vai trò');
    } finally {
      setChangingRole(false);
    }
  }

  async function handleToggleActive() {
    setError('');
    try {
      await apiClient.patch(`/agents/${member.id}/toggle-active`);
      onUpdated();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Lỗi thay đổi trạng thái');
    }
  }

  async function handleDelete() {
    if (!confirm(`Xoá nhân viên "${member.full_name}"? Hành động này không thể hoàn tác.`)) return;
    setError('');
    try {
      await apiClient.delete(`/agents/${member.id}`);
      onUpdated();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Lỗi xoá nhân viên');
    }
  }

  async function handleResetPassword() {
    if (newPassword.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }
    setResetting(true);
    setError('');
    try {
      await apiClient.patch(`/agents/${member.id}/reset-password`, { new_password: newPassword });
      setShowResetPw(false);
      setNewPassword('');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Lỗi đặt lại mật khẩu');
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      {error && <span className="text-xs text-red-500 mr-1">{error}</span>}

      {/* Role dropdown */}
      <select
        value={member.role}
        onChange={(e) => handleRoleChange(e.target.value)}
        disabled={changingRole || isSelf}
        className="px-2 py-1 text-xs border border-gray-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
        title={isSelf ? 'Không thể đổi vai trò của chính mình' : 'Đổi vai trò'}
      >
        <option value="agent">Nhân viên</option>
        <option value="manager">Quản lý</option>
        <option value="admin">Quản trị viên</option>
      </select>

      {/* Toggle active */}
      {!isSelf && (
        <button
          onClick={handleToggleActive}
          className={`p-1.5 rounded-md transition-colors ${
            member.is_active
              ? 'text-green-600 hover:bg-green-50'
              : 'text-gray-400 hover:bg-gray-100'
          }`}
          title={member.is_active ? 'Vô hiệu hóa' : 'Kích hoạt'}
        >
          <Power size={14} />
        </button>
      )}

      {/* Reset password */}
      {showResetPw ? (
        <div className="flex items-center gap-1">
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Mật khẩu mới"
            className="w-28 px-2 py-1 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <button
            onClick={handleResetPassword}
            disabled={resetting}
            className="px-2 py-1 text-xs text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {resetting ? '...' : 'Lưu'}
          </button>
          <button
            onClick={() => { setShowResetPw(false); setNewPassword(''); setError(''); }}
            className="px-2 py-1 text-xs text-gray-500 hover:text-gray-700"
          >
            Hủy
          </button>
        </div>
      ) : (
        <button
          onClick={() => setShowResetPw(true)}
          className="p-1.5 rounded-md text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
          title="Đặt lại mật khẩu"
        >
          <KeyRound size={14} />
        </button>
      )}

      {/* Delete */}
      {!isSelf && (
        <button
          onClick={handleDelete}
          className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
          title="Xoá nhân viên"
        >
          <Trash2 size={14} />
        </button>
      )}
    </div>
  );
}
