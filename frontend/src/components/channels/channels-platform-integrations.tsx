// Read-only platform integrations panel for the Channels page.
// Shows current FB / Zalo integration status with a deep link to /connections for management.
// Connect / disconnect actions have moved to the Connections module.
import { useEffect, useState, useCallback } from 'react';
import { AlertCircle, Copy, Check, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../api/api-client';

interface Integration {
  id: string;
  channel_id: string;
  platform: 'facebook' | 'zalo';
  external_id: string;
  display_name: string | null;
  status: 'active' | 'needs_reauth' | 'disabled';
  token_expires_at: string | null;
  last_refreshed_at: string | null;
  verify_token: string | null;
  webhook_url: string | null;
  connection_id: string | null;
}

interface Props {
  channelId: string;
}

const PLATFORMS: Array<{ key: 'facebook' | 'zalo'; label: string }> = [
  { key: 'facebook', label: 'Facebook Messenger' },
  { key: 'zalo', label: 'Zalo OA' },
];

function expiryColor(expires_at: string | null): string {
  if (!expires_at) return 'bg-gray-100 text-gray-600';
  const ms = new Date(expires_at).getTime() - Date.now();
  if (ms <= 0) return 'bg-red-100 text-red-700';
  const hours = ms / 3600_000;
  if (hours < 24) return 'bg-orange-100 text-orange-700';
  return 'bg-green-100 text-green-700';
}

function expiryLabel(expires_at: string | null): string {
  if (!expires_at) return 'Không có hạn';
  const ms = new Date(expires_at).getTime() - Date.now();
  if (ms <= 0) return 'Hết hạn';
  const hours = Math.floor(ms / 3600_000);
  if (hours >= 24) return `Còn ${Math.floor(hours / 24)} ngày`;
  return `Còn ${hours} giờ`;
}

export default function ChannelsPlatformIntegrations({ channelId }: Props) {
  const [items, setItems] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const navigate = useNavigate();

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const r = await apiClient.get<Integration[]>(`/channels/${channelId}/integrations`);
      setItems(r.data);
    } finally {
      setLoading(false);
    }
  }, [channelId]);

  useEffect(() => {
    reload();
  }, [reload]);

  function copyText(label: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
  }

  function manageLink(integration: Integration): string {
    // Deep link to the specific connection if available, else filter by platform
    if (integration.connection_id) {
      return `/connections/${integration.connection_id}`;
    }
    return `/connections?platform=${integration.platform}`;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-800">Nền tảng nhúng</h3>
        <button
          onClick={() => navigate('/connections')}
          className="text-xs text-blue-600 hover:underline flex items-center gap-1"
        >
          <ExternalLink size={11} />
          Quản lý Kết nối
        </button>
      </div>

      {loading && <p className="text-xs text-gray-400">Đang tải...</p>}

      {PLATFORMS.map((p) => {
        const integration = items.find((i) => i.platform === p.key);
        const isReauth = integration?.status === 'needs_reauth';
        return (
          <div
            key={p.key}
            className={`border rounded-lg p-3 ${
              isReauth ? 'border-red-300 bg-red-50' : 'border-gray-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-800">{p.label}</span>
                  {integration && (
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${expiryColor(integration.token_expires_at)}`}
                    >
                      {expiryLabel(integration.token_expires_at)}
                    </span>
                  )}
                  {isReauth && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-100 text-red-700 flex items-center gap-1">
                      <AlertCircle size={10} /> Cần kết nối lại
                    </span>
                  )}
                </div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {integration
                    ? integration.display_name || integration.external_id
                    : 'Chưa kết nối'}
                </div>
              </div>

              {/* Read-only: link to Connections module for management */}
              {integration ? (
                <button
                  onClick={() => navigate(manageLink(integration))}
                  className="text-xs px-2 py-1 rounded border border-blue-300 text-blue-600 hover:bg-blue-50 flex items-center gap-1"
                >
                  <ExternalLink size={11} />
                  Quản lý trong Kết nối
                </button>
              ) : (
                <button
                  onClick={() => navigate(`/connections?platform=${p.key}`)}
                  className="text-xs px-2 py-1 rounded border border-gray-300 text-gray-500 hover:bg-gray-50 flex items-center gap-1"
                >
                  <ExternalLink size={11} />
                  Kết nối tại đây
                </button>
              )}
            </div>

            {/* Webhook URL + verify token (read-only, copy-only) */}
            {integration && integration.platform === 'facebook' && (
              <div className="mt-2 pt-2 border-t border-gray-100 space-y-1.5">
                {integration.webhook_url && (
                  <CopyRow
                    label="Webhook URL"
                    value={integration.webhook_url}
                    copiedLabel={copied}
                    onCopy={(v) => copyText(`fb-url-${integration.id}`, v)}
                    copyKey={`fb-url-${integration.id}`}
                  />
                )}
                {integration.verify_token && (
                  <CopyRow
                    label="Verify Token"
                    value={integration.verify_token}
                    copiedLabel={copied}
                    onCopy={(v) => copyText(`fb-vt-${integration.id}`, v)}
                    copyKey={`fb-vt-${integration.id}`}
                  />
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function CopyRow({
  label,
  value,
  copyKey,
  copiedLabel,
  onCopy,
}: {
  label: string;
  value: string;
  copyKey: string;
  copiedLabel: string | null;
  onCopy: (v: string) => void;
}) {
  return (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="text-gray-500 font-medium w-20 shrink-0">{label}:</span>
      <code className="flex-1 px-1.5 py-0.5 bg-gray-50 border border-gray-200 rounded truncate text-gray-700">
        {value}
      </code>
      <button
        onClick={() => onCopy(value)}
        className="p-1 rounded hover:bg-gray-100 text-gray-500"
        title="Copy"
      >
        {copiedLabel === copyKey ? <Check size={12} className="text-green-600" /> : <Copy size={12} />}
      </button>
    </div>
  );
}
