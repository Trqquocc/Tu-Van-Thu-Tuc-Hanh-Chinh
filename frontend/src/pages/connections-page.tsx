/**
 * /connections — list all Connections (FB + Zalo) with filter tabs.
 * Card-based layout with platform icons, webhook status, channel count badges.
 * "Thêm kết nối" button opens ConnectionFormModal.
 * Clicking a card navigates to /connections/:id.
 */
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Link2,
  ArrowRight,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Hash,
  Layers,
} from 'lucide-react';
import {
  listConnections,
  deleteConnection,
  type Connection,
  type Platform,
} from '../api/connections-api';
import ConnectionFormModal from '../components/connections/connection-form-modal';

type Filter = 'all' | Platform;

const FILTER_TABS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'facebook', label: 'Facebook' },
  { key: 'zalo', label: 'Zalo' },
];

/** Platform visual configuration */
const PLATFORM_META: Record<
  Platform,
  { label: string; gradient: string; iconBg: string; accentColor: string; iconPath: string }
> = {
  facebook: {
    label: 'Facebook Messenger',
    gradient: 'from-blue-600 to-blue-500',
    iconBg: 'bg-blue-600',
    accentColor: 'text-blue-600',
    // Facebook 'f' letter approximated via SVG path
    iconPath:
      'M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z',
  },
  zalo: {
    label: 'Zalo OA',
    gradient: 'from-sky-500 to-cyan-500',
    iconBg: 'bg-sky-500',
    accentColor: 'text-sky-600',
    // Chat bubble icon for Zalo
    iconPath:
      'M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z',
  },
};

function formatDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

// ---------- Sub-components ----------

/** Animated green dot + label for webhook subscription status.
 *
 * For Facebook, webhook is registered at the App (Connection) level and
 * inbound events won't arrive unless it's active. However, the
 * ``webhook_subscribed`` flag only flips to ``true`` after Facebook issues
 * the first GET verification on our webhook endpoint. Once Pages are
 * successfully linked via OAuth + subscribed_apps, messages flow regardless.
 * Treat any connection that already has at least one linked channel as
 * effectively subscribed so the UI stops nagging admins about an already-
 * working connection.
 */
function WebhookStatus({
  subscribed,
  hasChannels,
}: {
  subscribed: boolean;
  hasChannels: boolean;
}) {
  if (subscribed || hasChannels) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
        </span>
        Đã đăng ký
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600">
      <span className="h-2 w-2 rounded-full bg-amber-400" />
      Chưa đăng ký
    </span>
  );
}

/** Skeleton card shown while loading */
function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5 animate-pulse">
      <div className="flex items-start gap-4 mb-4">
        <div className="w-12 h-12 rounded-xl bg-gray-200 shrink-0" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-4 bg-gray-200 rounded w-2/3" />
          <div className="h-3 bg-gray-100 rounded w-1/3" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="h-3 bg-gray-100 rounded w-full" />
        <div className="h-3 bg-gray-100 rounded w-4/5" />
      </div>
    </div>
  );
}

/** Empty state with illustration-style icon */
function EmptyState({ filter, onAdd }: { filter: Filter; onAdd: () => void }) {
  const platformLabel =
    filter === 'facebook' ? 'Facebook' : filter === 'zalo' ? 'Zalo' : null;
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="relative mb-6">
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-100 to-sky-100 flex items-center justify-center shadow-inner">
          <Link2 size={36} className="text-blue-400" strokeWidth={1.5} />
        </div>
        <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white border-2 border-gray-100 flex items-center justify-center shadow-sm">
          <Plus size={14} className="text-gray-400" />
        </div>
      </div>
      <p className="text-base font-semibold text-gray-800 mb-1.5">
        {platformLabel
          ? `Chưa có kết nối ${platformLabel} nào`
          : 'Chưa có kết nối nào'}
      </p>
      <p className="text-sm text-gray-400 max-w-xs leading-relaxed mb-6">
        Thêm kết nối Facebook hoặc Zalo để bắt đầu nhận tin nhắn từ Page / OA của bạn.
      </p>
      <button
        onClick={onAdd}
        className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 active:scale-95 transition-all shadow-sm shadow-blue-600/25"
      >
        <Plus size={15} />
        Thêm kết nối
      </button>
    </div>
  );
}

/** Single connection card */
function ConnectionCard({
  connection,
  onNavigate,
  onDelete,
  isDeleting,
}: {
  connection: Connection;
  onNavigate: (id: string) => void;
  onDelete: (c: Connection) => void;
  isDeleting: boolean;
}) {
  const meta = PLATFORM_META[connection.platform];

  return (
    <div
      className="group relative bg-white border border-gray-200 rounded-2xl p-5 hover:border-blue-200 hover:shadow-md hover:shadow-blue-500/5 transition-all duration-200 cursor-pointer"
      onClick={() => onNavigate(connection.id)}
    >
      {/* Top row: icon + name + delete */}
      <div className="flex items-start gap-3.5 mb-4">
        {/* Platform icon */}
        <div
          className={`w-12 h-12 rounded-xl ${meta.iconBg} flex items-center justify-center shrink-0 shadow-sm`}
        >
          <svg
            className="w-6 h-6 text-white"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <path d={meta.iconPath} />
          </svg>
        </div>

        {/* Name + platform label */}
        <div className="flex-1 min-w-0 pt-0.5">
          <h3 className="text-sm font-semibold text-gray-900 truncate leading-snug">
            {connection.name}
          </h3>
          <span className={`text-xs font-medium ${meta.accentColor}`}>
            {meta.label}
          </span>
        </div>

        {/* Delete button — stop propagation */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(connection);
          }}
          disabled={isDeleting}
          title="Xóa kết nối"
          className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all disabled:opacity-40"
        >
          {isDeleting ? (
            <span className="block w-4 h-4 rounded-full border-2 border-red-300 border-t-red-600 animate-spin" />
          ) : (
            <Trash2 size={14} />
          )}
        </button>
      </div>

      {/* App ID */}
      <div className="flex items-center gap-1.5 mb-3 px-2.5 py-1.5 bg-gray-50 rounded-lg border border-gray-100">
        <Hash size={11} className="text-gray-400 shrink-0" />
        <code className="text-xs text-gray-600 font-mono truncate">{connection.app_id}</code>
      </div>

      {/* Stats row: channel count + webhook status */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {/* Channel count badge */}
          <span className="inline-flex items-center gap-1 text-xs text-gray-500">
            <Layers size={12} className="text-gray-400" />
            <span className="font-medium text-gray-700">{connection.channel_count}</span>
            <span>kênh</span>
          </span>

          {/* Divider */}
          <span className="w-px h-3 bg-gray-200" />

          {/* Webhook status */}
          <WebhookStatus
            subscribed={connection.webhook_subscribed}
            hasChannels={connection.channel_count > 0}
          />
        </div>

        {/* Created date */}
        <span className="inline-flex items-center gap-1 text-[11px] text-gray-400">
          <Calendar size={11} />
          {formatDate(connection.created_at)}
        </span>
      </div>

      {/* Bottom navigate hint — visible on hover */}
      <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        <ArrowRight size={14} className="text-blue-400" />
      </div>
    </div>
  );
}

/** Slide-in toast notification */
function Toast({
  toast,
}: {
  toast: { type: 'success' | 'error'; msg: string } | null;
}) {
  if (!toast) return null;
  const isSuccess = toast.type === 'success';
  return (
    <div
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-sm font-medium transition-all duration-300 animate-[slideInUp_0.25s_ease-out] ${
        isSuccess
          ? 'bg-emerald-600 text-white shadow-emerald-600/20'
          : 'bg-red-600 text-white shadow-red-600/20'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 size={16} className="shrink-0" />
      ) : (
        <AlertCircle size={16} className="shrink-0" />
      )}
      {toast.msg}
    </div>
  );
}

// ---------- Page ----------

export default function ConnectionsPage() {
  const navigate = useNavigate();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setConnections(await listConnections());
    } catch {
      showToast('error', 'Không thể tải danh sách kết nối.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function showToast(type: 'success' | 'error', msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  }

  function handleSaved(saved: Connection) {
    setConnections((prev) => {
      const idx = prev.findIndex((c) => c.id === saved.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [saved, ...prev];
    });
    showToast('success', `Kết nối "${saved.name}" đã được lưu.`);
  }

  async function handleDelete(c: Connection) {
    if (c.channel_count > 0) {
      showToast(
        'error',
        `Không thể xóa: còn ${c.channel_count} kênh đang liên kết. Ngắt kết nối trước.`,
      );
      return;
    }
    if (!window.confirm(`Xóa kết nối "${c.name}"? Thao tác này không thể hoàn tác.`)) return;
    setDeletingId(c.id);
    try {
      await deleteConnection(c.id);
      setConnections((prev) => prev.filter((x) => x.id !== c.id));
      showToast('success', `Đã xóa "${c.name}".`);
    } catch (e: unknown) {
      const detail =
        e != null &&
        typeof e === 'object' &&
        'response' in e &&
        (e as { response?: { data?: { detail?: string } } }).response?.data?.detail;
      showToast('error', detail || 'Xóa thất bại.');
    } finally {
      setDeletingId(null);
    }
  }

  const countByPlatform = (p: Platform) => connections.filter((c) => c.platform === p).length;
  const filtered = filter === 'all' ? connections : connections.filter((c) => c.platform === filter);

  return (
    <div className="p-6 max-w-5xl">
      {/* ── Header ── */}
      <div className="flex items-start justify-between mb-7">
        <div>
          {/* Gradient accent bar above title */}
          <div className="flex items-center gap-2 mb-2">
            <div className="w-1 h-5 rounded-full bg-gradient-to-b from-blue-600 to-sky-400" />
            <h1 className="text-xl font-bold text-gray-900">Kết nối</h1>
          </div>
          <p className="text-sm text-gray-500 pl-3">
            Quản lý kết nối Facebook và Zalo dùng cho tích hợp webhook.
          </p>
        </div>

        {!loading && connections.length > 0 && (
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 active:scale-95 transition-all shadow-sm shadow-blue-600/25"
          >
            <Plus size={15} />
            Thêm kết nối
          </button>
        )}
      </div>

      {/* ── Filter tabs — pill-style ── */}
      {!loading && connections.length > 0 && (
        <div className="flex items-center gap-1.5 mb-6 p-1 bg-gray-100/80 rounded-xl w-fit">
          {FILTER_TABS.map((tab) => {
            const count =
              tab.key === 'all' ? connections.length : countByPlatform(tab.key as Platform);
            const isActive = filter === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-white text-gray-900 shadow-sm shadow-gray-200'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label}
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-full font-semibold transition-colors ${
                    isActive
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-gray-200 text-gray-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ── Content ── */}
      {loading ? (
        /* Loading skeleton grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState filter={filter} onAdd={() => setModalOpen(true)} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <ConnectionCard
              key={c.id}
              connection={c}
              onNavigate={(id) => navigate(`/connections/${id}`)}
              onDelete={handleDelete}
              isDeleting={deletingId === c.id}
            />
          ))}
        </div>
      )}

      {/* ── Modals ── */}
      {modalOpen && (
        <ConnectionFormModal
          onClose={() => setModalOpen(false)}
          onSaved={(saved) => {
            handleSaved(saved);
            setModalOpen(false);
          }}
        />
      )}

      {/* ── Toast ── */}
      <Toast toast={toast} />
    </div>
  );
}
