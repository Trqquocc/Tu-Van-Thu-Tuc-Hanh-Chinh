/**
 * Super-admin organizations list page.
 * Shows all orgs with status badges, counts, and row actions.
 * "+ Đơn vị mới" opens OrganizationCreateModal.
 */
import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Loader2, Eye } from 'lucide-react';
import {
  listOrganizations,
  lockOrganization,
  unlockOrganization,
  softDeleteOrganization,
  restoreOrganization,
  Organization,
  OrgStatus,
} from '../api/super-admin-api';
import OrganizationCreateModal from '../components/super-admin/organization-create-modal';

function StatusBadge({ status }: { status: OrgStatus }) {
  const map: Record<OrgStatus, { label: string; cls: string }> = {
    active: { label: 'Hoạt động', cls: 'bg-green-100 text-green-700' },
    locked: { label: '🔒 Tạm khoá', cls: 'bg-yellow-100 text-yellow-700' },
    deleted: { label: 'Đã xoá', cls: 'bg-red-100 text-red-600' },
  };
  const { label, cls } = map[status] ?? { label: status, cls: 'bg-gray-100 text-gray-600' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${cls}`}>
      {label}
    </span>
  );
}

function formatDate(str: string): string {
  return new Date(str).toLocaleDateString('vi-VN');
}

export default function SuperAdminOrganizationsPage() {
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDeleted, setShowDeleted] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const fetchOrgs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listOrganizations(showDeleted);
      setOrgs(data);
    } catch {
      setError('Không tải được danh sách đơn vị.');
    } finally {
      setLoading(false);
    }
  }, [showDeleted]);

  useEffect(() => {
    fetchOrgs();
  }, [fetchOrgs]);

  async function handleLock(org: Organization) {
    if (!window.confirm(`Tạm khoá đơn vị "${org.name}"?`)) return;
    setActionId(org.id);
    try {
      const updated = await lockOrganization(org.id);
      setOrgs((prev) => prev.map((o) => (o.id === org.id ? updated : o)));
    } catch {
      alert('Thao tác thất bại.');
    } finally {
      setActionId(null);
    }
  }

  async function handleUnlock(org: Organization) {
    if (!window.confirm(`Mở khoá đơn vị "${org.name}"?`)) return;
    setActionId(org.id);
    try {
      const updated = await unlockOrganization(org.id);
      setOrgs((prev) => prev.map((o) => (o.id === org.id ? updated : o)));
    } catch {
      alert('Thao tác thất bại.');
    } finally {
      setActionId(null);
    }
  }

  async function handleDelete(org: Organization) {
    if (!window.confirm(`Xoá đơn vị "${org.name}"? Thao tác này có thể khôi phục.`)) return;
    setActionId(org.id);
    try {
      const updated = await softDeleteOrganization(org.id);
      setOrgs((prev) => prev.map((o) => (o.id === org.id ? updated : o)));
    } catch {
      alert('Thao tác thất bại.');
    } finally {
      setActionId(null);
    }
  }

  async function handleRestore(org: Organization) {
    if (!window.confirm(`Khôi phục đơn vị "${org.name}"?`)) return;
    setActionId(org.id);
    try {
      const updated = await restoreOrganization(org.id);
      setOrgs((prev) => prev.map((o) => (o.id === org.id ? updated : o)));
    } catch {
      alert('Thao tác thất bại.');
    } finally {
      setActionId(null);
    }
  }

  const visibleOrgs = showDeleted ? orgs : orgs.filter((o) => o.status !== 'deleted');

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Quản lý Đơn vị</h1>
          <p className="text-sm text-gray-500 mt-0.5">Quản lý các tổ chức sử dụng hệ thống.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer"
        >
          <Plus size={15} />
          Đơn vị mới
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showDeleted}
            onChange={(e) => setShowDeleted(e.target.checked)}
            className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
          />
          Hiện đơn vị đã xoá
        </label>
        <span className="text-gray-300">|</span>
        <span className="text-sm text-gray-400">{visibleOrgs.length} đơn vị</span>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-gray-400 gap-2">
            <Loader2 size={20} className="animate-spin" />
            <span className="text-sm">Đang tải...</span>
          </div>
        ) : visibleOrgs.length === 0 ? (
          <p className="text-center text-sm text-gray-400 py-16">Không có đơn vị nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Tên</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Slug</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Trạng thái</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Agent</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Conversations</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Ngày tạo</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {visibleOrgs.map((org) => {
                  const busy = actionId === org.id;
                  return (
                    <tr key={org.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 font-medium text-gray-800">{org.name}</td>
                      <td className="px-4 py-3 text-gray-500 font-mono text-xs">{org.slug}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={org.status} />
                      </td>
                      <td className="px-4 py-3 text-right text-gray-700">{org.agent_count}</td>
                      <td className="px-4 py-3 text-right text-gray-700">{org.conversation_count}</td>
                      <td className="px-4 py-3 text-gray-500">{formatDate(org.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {/* View detail */}
                          <Link
                            to={`/super-admin/organizations/${org.id}`}
                            className="flex items-center gap-1 px-2.5 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          >
                            <Eye size={12} />
                            Xem
                          </Link>

                          {/* Lock / Unlock */}
                          {org.status === 'active' && (
                            <button
                              onClick={() => handleLock(org)}
                              disabled={busy}
                              className="flex items-center gap-1 px-2.5 py-1 text-xs text-yellow-600 hover:bg-yellow-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              {busy ? <Loader2 size={11} className="animate-spin" /> : null}
                              Tạm khoá
                            </button>
                          )}
                          {org.status === 'locked' && (
                            <button
                              onClick={() => handleUnlock(org)}
                              disabled={busy}
                              className="flex items-center gap-1 px-2.5 py-1 text-xs text-green-600 hover:bg-green-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              {busy ? <Loader2 size={11} className="animate-spin" /> : null}
                              Mở khoá
                            </button>
                          )}

                          {/* Delete / Restore */}
                          {org.status !== 'deleted' ? (
                            <button
                              onClick={() => handleDelete(org)}
                              disabled={busy}
                              className="flex items-center gap-1 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              {busy ? <Loader2 size={11} className="animate-spin" /> : null}
                              Xoá
                            </button>
                          ) : (
                            <button
                              onClick={() => handleRestore(org)}
                              disabled={busy}
                              className="flex items-center gap-1 px-2.5 py-1 text-xs text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              {busy ? <Loader2 size={11} className="animate-spin" /> : null}
                              Khôi phục
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create modal */}
      {showCreate && (
        <OrganizationCreateModal
          onClose={() => setShowCreate(false)}
          onCreated={fetchOrgs}
        />
      )}
    </div>
  );
}
