/**
 * Super-admin organization detail page.
 * Tabs: Thông tin | Quản trị viên | Lịch sử (placeholder).
 * Sticky "Truy cập đơn vị này" impersonate button.
 */
import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Pencil,
  Lock,
  Unlock,
  Trash2,
  RotateCcw,
  LogIn,
  Loader2,
  Building2,
} from 'lucide-react';
import {
  getOrganization,
  lockOrganization,
  unlockOrganization,
  softDeleteOrganization,
  restoreOrganization,
  Organization,
  OrgStatus,
} from '../api/super-admin-api';
import { useAuth } from '../contexts/auth-context';
import OrganizationEditModal from '../components/super-admin/organization-edit-modal';
import OrgAdminsSection from '../components/super-admin/org-admins-section';

type Tab = 'info' | 'admins' | 'history';

function StatusBadge({ status }: { status: OrgStatus }) {
  const map: Record<OrgStatus, { label: string; cls: string }> = {
    active: { label: 'Hoạt động', cls: 'bg-green-100 text-green-700' },
    locked: { label: '🔒 Tạm khoá', cls: 'bg-yellow-100 text-yellow-700' },
    deleted: { label: 'Đã xoá', cls: 'bg-red-100 text-red-600' },
  };
  const { label, cls } = map[status] ?? { label: status, cls: 'bg-gray-100 text-gray-600' };
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-4">
      <span className="text-xs font-medium text-gray-500 w-32 flex-shrink-0 pt-0.5">{label}</span>
      <span className="text-sm text-gray-800 flex-1">{value ?? '—'}</span>
    </div>
  );
}

export default function SuperAdminOrganizationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { switchOrg } = useAuth();

  const [org, setOrg] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('info');
  const [showEdit, setShowEdit] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [impersonating, setImpersonating] = useState(false);

  const fetchOrg = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getOrganization(id);
      setOrg(data);
    } catch {
      setError('Không tải được thông tin đơn vị.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrg();
  }, [fetchOrg]);

  async function handleLock() {
    if (!org || !window.confirm(`Tạm khoá đơn vị "${org.name}"?`)) return;
    setActionLoading(true);
    try {
      const updated = await lockOrganization(org.id);
      setOrg(updated);
    } catch {
      alert('Thao tác thất bại.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleUnlock() {
    if (!org || !window.confirm(`Mở khoá đơn vị "${org.name}"?`)) return;
    setActionLoading(true);
    try {
      const updated = await unlockOrganization(org.id);
      setOrg(updated);
    } catch {
      alert('Thao tác thất bại.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDelete() {
    if (!org || !window.confirm(`Xoá đơn vị "${org.name}"? Có thể khôi phục sau.`)) return;
    setActionLoading(true);
    try {
      const updated = await softDeleteOrganization(org.id);
      setOrg(updated);
    } catch {
      alert('Thao tác thất bại.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleRestore() {
    if (!org || !window.confirm(`Khôi phục đơn vị "${org.name}"?`)) return;
    setActionLoading(true);
    try {
      const updated = await restoreOrganization(org.id);
      setOrg(updated);
    } catch {
      alert('Thao tác thất bại.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleImpersonate() {
    if (!org) return;
    if (!window.confirm(`Chuyển sang xem dữ liệu của đơn vị "${org.name}"?\n\nTrang sẽ tải lại.`)) return;
    setImpersonating(true);
    try {
      await switchOrg(org.id);
    } catch {
      alert('Không thể truy cập đơn vị này.');
      setImpersonating(false);
    }
  }

  const tabs: Array<{ key: Tab; label: string }> = [
    { key: 'info', label: 'Thông tin' },
    { key: 'admins', label: 'Quản trị viên đơn vị' },
    { key: 'history', label: 'Lịch sử' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400 gap-2">
        <Loader2 size={20} className="animate-spin" />
        <span className="text-sm">Đang tải...</span>
      </div>
    );
  }

  if (error || !org) {
    return (
      <div className="p-6">
        <p className="text-sm text-red-600">{error ?? 'Không tìm thấy đơn vị.'}</p>
        <button
          onClick={() => navigate('/super-admin/organizations')}
          className="mt-3 text-sm text-blue-600 hover:underline cursor-pointer"
        >
          ← Quay lại danh sách
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      {/* Back link */}
      <button
        onClick={() => navigate('/super-admin/organizations')}
        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors cursor-pointer"
      >
        <ArrowLeft size={14} />
        Quay lại danh sách
      </button>

      {/* Org header card */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-start gap-4">
          {/* Logo or placeholder */}
          <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center flex-shrink-0 shadow-sm">
            {org.logo_url ? (
              <img src={org.logo_url} alt={org.name} className="w-full h-full object-cover rounded-xl" />
            ) : (
              <Building2 size={24} className="text-white" strokeWidth={1.5} />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-lg font-bold text-gray-900">{org.name}</h1>
              <StatusBadge status={org.status} />
            </div>
            <p className="text-xs text-gray-400 font-mono mt-0.5">{org.slug}</p>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
            <button
              onClick={() => setShowEdit(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-gray-200 hover:bg-gray-50 rounded-lg transition-colors cursor-pointer"
            >
              <Pencil size={12} />
              Sửa
            </button>

            {org.status === 'active' && (
              <button
                onClick={handleLock}
                disabled={actionLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-yellow-700 border border-yellow-200 hover:bg-yellow-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Lock size={12} />
                Tạm khoá
              </button>
            )}
            {org.status === 'locked' && (
              <button
                onClick={handleUnlock}
                disabled={actionLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-green-700 border border-green-200 hover:bg-green-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Unlock size={12} />
                Mở khoá
              </button>
            )}
            {org.status !== 'deleted' ? (
              <button
                onClick={handleDelete}
                disabled={actionLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-red-600 border border-red-200 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Trash2 size={12} />
                Xoá
              </button>
            ) : (
              <button
                onClick={handleRestore}
                disabled={actionLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-emerald-600 border border-emerald-200 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw size={12} />
                Khôi phục
              </button>
            )}

            {/* Impersonate CTA */}
            {org.status === 'active' && (
              <button
                onClick={handleImpersonate}
                disabled={impersonating}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer"
              >
                {impersonating
                  ? <Loader2 size={12} className="animate-spin" />
                  : <LogIn size={12} />
                }
                Truy cập đơn vị này
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Tab bar */}
        <div className="flex border-b border-gray-100 px-4">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={[
                'px-4 py-3 text-sm font-medium border-b-2 transition-colors cursor-pointer',
                tab === t.key
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-800',
              ].join(' ')}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="p-5">
          {tab === 'info' && (
            <div className="space-y-3">
              <InfoRow label="Tên đơn vị" value={org.name} />
              <InfoRow label="Slug" value={<span className="font-mono text-xs">{org.slug}</span>} />
              <InfoRow label="Trạng thái" value={<StatusBadge status={org.status} />} />
              <InfoRow label="Logo URL" value={org.logo_url ?? '—'} />
              <InfoRow label="Ghi chú" value={org.notes} />
              <InfoRow
                label="Số nhân viên"
                value={org.agent_count.toLocaleString('vi-VN')}
              />
              <InfoRow
                label="Conversations"
                value={org.conversation_count.toLocaleString('vi-VN')}
              />
              <InfoRow
                label="Ngày tạo"
                value={new Date(org.created_at).toLocaleString('vi-VN')}
              />
              {org.deleted_at && (
                <InfoRow
                  label="Ngày xoá"
                  value={new Date(org.deleted_at).toLocaleString('vi-VN')}
                />
              )}
            </div>
          )}

          {tab === 'admins' && <OrgAdminsSection orgId={org.id} />}

          {tab === 'history' && (
            <div className="text-center py-12 text-gray-400">
              <p className="text-sm">Tính năng lịch sử audit sẽ có trong phiên bản tiếp theo.</p>
            </div>
          )}
        </div>
      </div>

      {/* Edit modal */}
      {showEdit && (
        <OrganizationEditModal
          org={org}
          onClose={() => setShowEdit(false)}
          onSaved={(updated) => {
            setOrg(updated);
            setShowEdit(false);
          }}
        />
      )}
    </div>
  );
}
