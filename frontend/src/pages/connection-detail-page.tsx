/**
 * /connections/:id — Connection detail page (modern redesign).
 *
 * Layout:
 *   Breadcrumb navigation
 *   Hero section (platform icon, name, status badge, app_id)
 *   Info cards grid (webhook URL, verify token, webhook status, channel count)
 *   OAuth section (connect/reconnect card with channel picker)
 *   Linked integrations (cards instead of table rows)
 *   Stats section (conversations, messages, last event)
 *   Danger zone (red-tinted card)
 */
import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Pencil,
  RefreshCw,
  Trash2,
  Copy,
  Check,
  Link2,
  ShieldCheck,
  Activity,
  Layers,
  MessageSquare,
  Clock,
  Unplug,
  ExternalLink,
  ChevronRight,
  Zap,
} from 'lucide-react';
import {
  getConnection,
  getConnectionIntegrations,
  getConnectionStats,
  deleteConnection,
  updateIntegrationChannel,
  type Connection,
  type LinkedIntegration,
  type ConnectionStats,
} from '../api/connections-api';
import apiClient from '../api/api-client';
import { type WidgetConfig } from '../types';
import ConnectionWebhookSection from '../components/connections/connection-webhook-section';
import ConnectionOAuthSection from '../components/connections/connection-oauth-section';
import ConnectionFormModal from '../components/connections/connection-form-modal';
import ConnectionFbPagePickerModal from '../components/connections/connection-fb-page-picker-modal';

/* ─── Utilities ─────────────────────────────────────────────────────────── */

function formatDateTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function expiryColor(expires_at: string | null): string {
  if (!expires_at) return 'bg-gray-100 text-gray-600 border-gray-200';
  const ms = new Date(expires_at).getTime() - Date.now();
  if (ms <= 0) return 'bg-red-100 text-red-700 border-red-200';
  if (ms / 3_600_000 < 24) return 'bg-orange-100 text-orange-700 border-orange-200';
  return 'bg-emerald-100 text-emerald-700 border-emerald-200';
}

function expiryLabel(expires_at: string | null): string {
  if (!expires_at) return 'Không hạn';
  const ms = new Date(expires_at).getTime() - Date.now();
  if (ms <= 0) return 'Hết hạn';
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 24) return `Còn ${Math.floor(hours / 24)} ngày`;
  return `Còn ${hours}h`;
}

/* ─── Platform meta ─────────────────────────────────────────────────────── */

const PLATFORM_META = {
  facebook: {
    label: 'Facebook',
    gradient: 'from-blue-500 to-blue-700',
    iconBg: 'bg-blue-600',
    badgeClasses: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: 'f',
  },
  zalo: {
    label: 'Zalo',
    gradient: 'from-sky-400 to-sky-600',
    iconBg: 'bg-sky-500',
    badgeClasses: 'bg-sky-50 text-sky-700 border-sky-200',
    icon: 'z',
  },
} as const;

/* ─── Copy button with tooltip ──────────────────────────────────────────── */

function CopyButton({ value, className = '' }: { value: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <button
      onClick={handleCopy}
      title={copied ? 'Đã sao chép!' : 'Sao chép'}
      className={`relative p-1.5 rounded-md transition-all ${
        copied
          ? 'text-emerald-600 bg-emerald-50'
          : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
      } ${className}`}
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
      {copied && (
        <span className="absolute -top-7 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap pointer-events-none">
          Đã sao chép!
        </span>
      )}
    </button>
  );
}

/* ─── Loading skeleton ──────────────────────────────────────────────────── */

function LoadingSkeleton() {
  return (
    <div className="p-6 max-w-5xl space-y-6 animate-pulse">
      {/* Breadcrumb skeleton */}
      <div className="flex items-center gap-2">
        <div className="h-4 w-20 bg-gray-200 rounded" />
        <div className="h-3 w-3 bg-gray-200 rounded" />
        <div className="h-4 w-32 bg-gray-200 rounded" />
      </div>
      {/* Hero skeleton */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gray-200" />
          <div className="space-y-2 flex-1">
            <div className="h-6 w-48 bg-gray-200 rounded" />
            <div className="h-4 w-36 bg-gray-200 rounded" />
          </div>
        </div>
      </div>
      {/* Cards skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
            <div className="h-3 w-20 bg-gray-200 rounded" />
            <div className="h-5 w-full bg-gray-200 rounded" />
          </div>
        ))}
      </div>
      {/* Two-column skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4 h-48" />
        <div className="bg-white border border-gray-200 rounded-xl p-4 h-48" />
      </div>
    </div>
  );
}

/* ─── Info card ─────────────────────────────────────────────────────────── */

interface InfoCardProps {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
  iconBgClass?: string;
  action?: React.ReactNode;
}

function InfoCard({ icon, label, children, iconBgClass = 'bg-gray-100 text-gray-500', action }: InfoCardProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${iconBgClass}`}>
          {icon}
        </div>
        {action}
      </div>
      <p className="text-xs text-gray-500 font-medium mb-1">{label}</p>
      {children}
    </div>
  );
}

/* ─── Integration card (replaces table row) ─────────────────────────────── */

function IntegrationCard({
  item,
  channels,
  connectionId,
  onDisconnect,
  disconnecting,
  onChannelChanged,
}: {
  item: LinkedIntegration;
  channels: WidgetConfig[];
  connectionId: string;
  onDisconnect: (item: LinkedIntegration) => void;
  disconnecting: boolean;
  onChannelChanged: () => void;
}) {
  const navigate = useNavigate();
  const [editingChannel, setEditingChannel] = useState(false);
  const [draftChannelId, setDraftChannelId] = useState<string>(item.channel_id);
  const [saving, setSaving] = useState(false);
  const [chErr, setChErr] = useState<string | null>(null);
  const statusMeta =
    item.status === 'active'
      ? { label: 'Hoạt động', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
      : item.status === 'needs_reauth'
      ? { label: 'Cần kết nối lại', classes: 'bg-red-50 text-red-700 border-red-200' }
      : { label: item.status, classes: 'bg-gray-100 text-gray-500 border-gray-200' };

  async function handleSaveChannel() {
    if (draftChannelId === item.channel_id) {
      setEditingChannel(false);
      return;
    }
    setSaving(true);
    setChErr(null);
    try {
      await updateIntegrationChannel(connectionId, item.integration_id, draftChannelId);
      setEditingChannel(false);
      onChannelChanged();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      setChErr(err?.response?.data?.detail || 'Đổi kênh thất bại');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-3">
      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          {editingChannel ? (
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-gray-600">Kênh liên kết</label>
              <select
                value={draftChannelId}
                onChange={(e) => setDraftChannelId(e.target.value)}
                className="w-full text-xs px-2 py-1.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id ?? ''}>
                    {ch.channel_name || ch.id}
                  </option>
                ))}
              </select>
              {chErr && <p className="text-[11px] text-red-600">{chErr}</p>}
              <div className="flex gap-1.5">
                <button
                  onClick={handleSaveChannel}
                  disabled={saving}
                  className="flex-1 text-[11px] px-2 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Đang lưu…' : 'Lưu'}
                </button>
                <button
                  onClick={() => {
                    setEditingChannel(false);
                    setDraftChannelId(item.channel_id);
                    setChErr(null);
                  }}
                  disabled={saving}
                  className="text-[11px] px-2 py-1 rounded border border-gray-300 text-gray-600 hover:bg-gray-50"
                >
                  Hủy
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <button
                onClick={() => navigate('/channels')}
                className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline inline-flex items-center gap-1 truncate"
              >
                {item.channel_name || item.channel_id}
                <ExternalLink size={11} className="shrink-0" />
              </button>
              {channels.length > 1 && (
                <button
                  onClick={() => setEditingChannel(true)}
                  title="Đổi kênh liên kết"
                  className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                >
                  <Pencil size={11} />
                </button>
              )}
            </div>
          )}
          {!editingChannel && (
            <div className="mt-0.5 space-y-0.5">
              <p className="text-xs font-medium text-gray-700 truncate">
                {item.display_name || '—'}
              </p>
              <p className="text-[11px] font-mono text-gray-400 truncate">{item.external_id}</p>
            </div>
          )}
        </div>
        {!editingChannel && (
          <button
            onClick={() => onDisconnect(item)}
            disabled={disconnecting}
            title="Ngắt kết nối"
            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-40 shrink-0"
          >
            <Unplug size={14} />
          </button>
        )}
      </div>

      {/* Status + token row */}
      <div className="flex items-center gap-2 flex-wrap">
        <span
          className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${statusMeta.classes}`}
        >
          {statusMeta.label}
        </span>
        <span
          className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${expiryColor(item.token_expires_at)}`}
        >
          Token: {expiryLabel(item.token_expires_at)}
        </span>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-gray-100 text-center">
        <div>
          <p className="text-xs font-bold text-gray-800">{item.conversations_count}</p>
          <p className="text-[10px] text-gray-400">Cuộc trò chuyện</p>
        </div>
        <div>
          <p className="text-xs font-bold text-gray-800">{item.messages_count}</p>
          <p className="text-[10px] text-gray-400">Tin nhắn</p>
        </div>
        <div>
          <p className="text-xs font-bold text-gray-800 truncate">
            {item.last_message_at ? formatDateTime(item.last_message_at) : '—'}
          </p>
          <p className="text-[10px] text-gray-400">Tin cuối</p>
        </div>
      </div>
    </div>
  );
}

/* ─── Linked integrations section ───────────────────────────────────────── */

function LinkedIntegrationsSection({
  integrations,
  channels,
  connectionId,
  onDisconnected,
  onChannelChanged,
}: {
  integrations: LinkedIntegration[];
  channels: WidgetConfig[];
  connectionId: string;
  onDisconnected: () => void;
  onChannelChanged: () => void;
}) {
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);

  async function handleDisconnect(item: LinkedIntegration) {
    const label = item.display_name || item.external_id;
    if (!window.confirm(`Ngắt kết nối "${label}" khỏi kênh này?`)) return;
    setDisconnectingId(item.integration_id);
    try {
      await apiClient.delete(
        `/channels/${item.channel_id}/integrations/${item.platform}`,
      );
      onDisconnected();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      alert(err?.response?.data?.detail || 'Ngắt kết nối thất bại');
    } finally {
      setDisconnectingId(null);
    }
  }

  if (integrations.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-8 text-center shadow-sm">
        <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
          <Layers size={20} className="text-gray-400" />
        </div>
        <p className="text-sm font-medium text-gray-700 mb-1">Chưa có kênh liên kết</p>
        <p className="text-xs text-gray-400">
          Sử dụng nút "Kết nối" ở trên để liên kết Page hoặc OA đầu tiên.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {integrations.map((item) => (
        <IntegrationCard
          key={item.integration_id}
          item={item}
          channels={channels}
          connectionId={connectionId}
          onDisconnect={handleDisconnect}
          disconnecting={disconnectingId === item.integration_id}
          onChannelChanged={onChannelChanged}
        />
      ))}
    </div>
  );
}

/* ─── Stats section ─────────────────────────────────────────────────────── */

function StatsSection({ stats }: { stats: ConnectionStats }) {
  const items = [
    {
      label: 'Cuộc trò chuyện',
      value: stats.conversations_total.toLocaleString(),
      icon: <MessageSquare size={16} />,
      iconBg: 'bg-violet-100 text-violet-600',
    },
    {
      label: 'Tin nhắn (tổng)',
      value: stats.messages_total.toLocaleString(),
      icon: <Activity size={16} />,
      iconBg: 'bg-blue-100 text-blue-600',
    },
    {
      label: 'Tin nhắn 7 ngày',
      value: stats.messages_7d.toLocaleString(),
      icon: <Zap size={16} />,
      iconBg: 'bg-amber-100 text-amber-600',
    },
    {
      label: 'Sự kiện cuối',
      value: formatDateTime(stats.last_event_at),
      icon: <Clock size={16} />,
      iconBg: 'bg-gray-100 text-gray-500',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {items.map((item) => (
        <div
          key={item.label}
          className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow"
        >
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-3 ${item.iconBg}`}>
            {item.icon}
          </div>
          <p className="text-xs text-gray-500 font-medium mb-0.5">{item.label}</p>
          <p className="text-base font-bold text-gray-800">{item.value}</p>
        </div>
      ))}
    </div>
  );
}

/* ─── Main page ─────────────────────────────────────────────────────────── */

export default function ConnectionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [connection, setConnection] = useState<Connection | null>(null);
  const [integrations, setIntegrations] = useState<LinkedIntegration[]>([]);
  const [stats, setStats] = useState<ConnectionStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Channel selection for OAuth — fetch channels and let user pick
  const [channels, setChannels] = useState<WidgetConfig[]>([]);
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);

  // FB page picker from OAuth callback
  const [fbPickPendingId, setFbPickPendingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [conn, intgs] = await Promise.all([
        getConnection(id),
        getConnectionIntegrations(id),
      ]);
      setConnection(conn);
      setIntegrations(intgs);
      // Stats are non-critical — fetch separately so failures don't block render
      getConnectionStats(id)
        .then(setStats)
        .catch(() => { /* non-critical */ });
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      setError(err?.response?.data?.detail || 'Không thể tải chi tiết kết nối.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // Fetch channels for the OAuth section channel-picker
  useEffect(() => {
    apiClient
      .get<WidgetConfig[]>('/widget-config/list')
      .then((r) => {
        setChannels(r.data);
        if (r.data.length === 1) setSelectedChannelId(r.data[0].id ?? null);
      })
      .catch(() => { /* non-critical */ });
  }, []);

  // Detect ?fb_pick=<pending_id> from OAuth callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pick = params.get('fb_pick');
    if (pick) {
      setFbPickPendingId(pick);
      params.delete('fb_pick');
      window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);
    }
  }, []);

  function showToast(type: 'success' | 'error', msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  }

  async function handleDelete() {
    if (!connection) return;
    if (connection.channel_count > 0) {
      showToast('error', `Không thể xóa: còn ${connection.channel_count} kênh liên kết.`);
      return;
    }
    if (!window.confirm(`Xóa kết nối "${connection.name}"? Thao tác này không thể hoàn tác.`)) return;
    setDeleting(true);
    try {
      await deleteConnection(connection.id);
      navigate('/connections');
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      showToast('error', err?.response?.data?.detail || 'Xóa thất bại.');
      setDeleting(false);
    }
  }

  /* ── States ── */

  if (loading) return <LoadingSkeleton />;

  if (error || !connection) {
    return (
      <div className="p-6">
        <p className="text-sm text-red-600">{error || 'Không tìm thấy kết nối.'}</p>
        <button
          onClick={() => navigate('/connections')}
          className="mt-3 text-sm text-blue-600 hover:underline"
        >
          Quay lại danh sách
        </button>
      </div>
    );
  }

  const platformMeta =
    PLATFORM_META[connection.platform] ??
    ({ label: connection.platform, gradient: 'from-gray-500 to-gray-700', iconBg: 'bg-gray-500', badgeClasses: 'bg-gray-100 text-gray-600 border-gray-200', icon: '?' } as const);

  const statusBadge =
    connection.status === 'active' || !connection.status
      ? { label: 'Hoạt động', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
      : { label: 'Tắt', classes: 'bg-gray-100 text-gray-500 border-gray-200' };

  /* ── Render ── */

  return (
    <div className="p-6 max-w-5xl space-y-6">

      {/* ── Breadcrumb ── */}
      <nav className="flex items-center gap-1.5 text-sm text-gray-500">
        <button
          onClick={() => navigate('/connections')}
          className="hover:text-gray-800 transition-colors flex items-center gap-1"
        >
          <ArrowLeft size={14} />
          Kết nối
        </button>
        <ChevronRight size={14} className="text-gray-300" />
        <span className="text-gray-800 font-medium truncate max-w-xs">{connection.name}</span>
      </nav>

      {/* ── Hero section ── */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
        {/* Gradient stripe */}
        <div className={`h-1.5 w-full bg-gradient-to-r ${platformMeta.gradient}`} />

        <div className="p-6 flex items-start gap-5">
          {/* Platform icon */}
          <div
            className={`w-14 h-14 rounded-2xl ${platformMeta.iconBg} flex items-center justify-center shadow-md shrink-0`}
          >
            <span className="text-white text-2xl font-bold uppercase">
              {platformMeta.icon}
            </span>
          </div>

          {/* Meta */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h1 className="text-xl font-bold text-gray-900 truncate">{connection.name}</h1>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${platformMeta.badgeClasses}`}
              >
                {platformMeta.label}
              </span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${statusBadge.classes}`}
              >
                {statusBadge.label}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <span className="font-medium">App ID:</span>
              <code className="font-mono bg-gray-50 border border-gray-200 px-1.5 py-0.5 rounded text-gray-700">
                {connection.app_id}
              </code>
              <CopyButton value={connection.app_id} />
            </div>
            <p className="text-xs text-gray-400 mt-1">
              Tạo lúc {formatDateTime(connection.created_at)} · Cập nhật {formatDateTime(connection.updated_at)}
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setEditOpen(true)}
              className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
              title="Chỉnh sửa"
            >
              <Pencil size={16} />
            </button>
            <button
              onClick={load}
              className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
              title="Làm mới"
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Info cards grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Webhook URL */}
        <InfoCard
          label="Webhook URL"
          icon={<Link2 size={15} />}
          iconBgClass="bg-blue-100 text-blue-600"
          action={connection.webhook_url ? <CopyButton value={connection.webhook_url} /> : undefined}
        >
          {connection.webhook_url ? (
            <code className="text-[11px] font-mono text-gray-600 break-all leading-relaxed">
              {connection.webhook_url}
            </code>
          ) : (
            <p className="text-xs text-gray-400">Chưa có</p>
          )}
        </InfoCard>

        {/* Verify Token */}
        <InfoCard
          label="Verify Token"
          icon={<ShieldCheck size={15} />}
          iconBgClass="bg-emerald-100 text-emerald-600"
          action={
            connection.verify_token ? (
              <CopyButton value={connection.verify_token} />
            ) : undefined
          }
        >
          {connection.verify_token ? (
            <code className="text-[11px] font-mono text-gray-600 tracking-widest">
              ••••••••••••
            </code>
          ) : (
            <p className="text-xs text-gray-400">
              {connection.platform === 'zalo' ? 'Dùng OA Secret Key' : 'Chưa có'}
            </p>
          )}
        </InfoCard>

        {/* Webhook status — treat "has channels" as effectively subscribed:
             once Pages/OAs are linked and subscribed_apps succeeded, webhook
             is functional regardless of the per-connection verify flag. */}
        {(() => {
          const effectiveSubscribed =
            connection.webhook_subscribed || connection.channel_count > 0;
          return (
            <InfoCard
              label="Webhook Status"
              icon={<Activity size={15} />}
              iconBgClass={
                effectiveSubscribed
                  ? 'bg-emerald-100 text-emerald-600'
                  : 'bg-amber-100 text-amber-600'
              }
            >
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded-full border inline-block mt-1 ${
                  effectiveSubscribed
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                {effectiveSubscribed ? 'Đã đăng ký' : 'Chưa đăng ký'}
              </span>
            </InfoCard>
          );
        })()}

        {/* Channel count */}
        <InfoCard
          label="Kênh liên kết"
          icon={<Layers size={15} />}
          iconBgClass="bg-violet-100 text-violet-600"
        >
          <p className="text-2xl font-bold text-gray-900 mt-1">{connection.channel_count}</p>
        </InfoCard>
      </div>

      {/* ── Webhook config + OAuth side by side ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ConnectionWebhookSection
          connection={connection}
          onTokenRegenerated={(token) =>
            setConnection((prev) => (prev ? { ...prev, verify_token: token } : prev))
          }
          onConnectionUpdated={(updated) => setConnection(updated)}
        />

        <div className="space-y-3">
          {/* Channel picker — for linking a NEW page/OA to a channel. The
              currently-linked integrations live in their own card below and
              can be rebound there. Keep picker visible even with only one
              channel so users understand which channel a new OAuth will
              attach to. */}
          {channels.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
              <label className="block">
                <span className="text-xs font-semibold text-gray-700">
                  Chọn kênh cho liên kết mới
                </span>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Kênh này sẽ nhận Page/OA mới sau khi OAuth thành công.
                  Để đổi kênh cho tích hợp đã có, bấm biểu tượng <span className="inline-flex align-middle"><Pencil size={10} /></span> bên cạnh tên kênh ở khu “Tích hợp đang liên kết”.
                </p>
                {channels.length > 1 ? (
                  <select
                    value={selectedChannelId ?? ''}
                    onChange={(e) => setSelectedChannelId(e.target.value || null)}
                    className="mt-2 w-full text-sm px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="">— Chọn kênh —</option>
                    {channels.map((ch) => (
                      <option key={ch.id} value={ch.id ?? ''}>
                        {ch.channel_name || ch.id}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="mt-2 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700">
                    {channels[0].channel_name || channels[0].id}
                  </div>
                )}
              </label>
            </div>
          )}

          <ConnectionOAuthSection
            connection={connection}
            channelId={selectedChannelId}
            onLinked={load}
          />
        </div>
      </div>

      {/* ── Linked integrations ── */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-gray-800">
            Tích hợp đang liên kết
            <span className="ml-2 text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
              {integrations.length}
            </span>
          </h2>
        </div>
        <LinkedIntegrationsSection
          integrations={integrations}
          channels={channels}
          connectionId={connection.id}
          onDisconnected={load}
          onChannelChanged={load}
        />
      </section>

      {/* ── Stats section (conditional) ── */}
      {stats && (
        <section>
          <h2 className="text-sm font-bold text-gray-800 mb-4">Thống kê</h2>
          <StatsSection stats={stats} />
        </section>
      )}

      {/* ── Danger zone ── */}
      <div className="border border-red-200 rounded-2xl p-5 bg-red-50/60 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 bg-red-100 rounded-xl flex items-center justify-center shrink-0">
            <Trash2 size={16} className="text-red-600" />
          </div>
          <div className="flex-1">
            <h2 className="text-sm font-bold text-red-700 mb-1">Vùng nguy hiểm</h2>
            <p className="text-xs text-red-600 mb-3">
              Xóa kết nối này sẽ gỡ bỏ toàn bộ cấu hình webhook. Chỉ có thể xóa khi không còn kênh nào liên kết.
            </p>
            <button
              onClick={handleDelete}
              disabled={deleting || connection.channel_count > 0}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-red-600 text-white rounded-xl hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm"
            >
              <Trash2 size={14} />
              {deleting ? 'Đang xóa...' : 'Xóa kết nối'}
            </button>
            {connection.channel_count > 0 && (
              <p className="text-xs text-red-500 mt-2">
                Vui lòng ngắt {connection.channel_count} kênh liên kết trước khi xóa.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ── Edit modal ── */}
      {editOpen && (
        <ConnectionFormModal
          connection={connection}
          onClose={() => setEditOpen(false)}
          onSaved={(saved) => {
            setConnection(saved);
            setEditOpen(false);
            showToast('success', 'Đã cập nhật.');
          }}
        />
      )}

      {/* ── FB page picker from OAuth callback ── */}
      {fbPickPendingId && (
        <ConnectionFbPagePickerModal
          pendingId={fbPickPendingId}
          onClose={() => setFbPickPendingId(null)}
          onConnected={() => {
            setFbPickPendingId(null);
            load();
          }}
        />
      )}

      {/* ── Toast ── */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl shadow-xl text-sm font-semibold transition-all ${
            toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
