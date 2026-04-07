// Channel platform integrations panel — connect/refresh/disconnect Facebook & Zalo
// for the current WidgetConfig channel. Shows token expiry status with traffic-light colors.
import { useEffect, useState, useCallback } from 'react';
import { RefreshCw, Plug, Unplug, AlertCircle } from 'lucide-react';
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

  async function handleConnect(platform: 'facebook' | 'zalo') {
    const appId = window.prompt(`Nhập App ID ${platform}:`);
    if (!appId) return;
    const appSecret = window.prompt(`Nhập App Secret ${platform}:`);
    if (!appSecret) return;
    // POST credentials in body, then redirect to the returned OAuth URL
    const res = await apiClient.post<{ redirect_url: string }>(
      `/channels/${channelId}/integrations/${platform}/oauth-start`,
      { app_id: appId, app_secret: appSecret },
    );
    window.location.href = res.data.redirect_url;
  }

  async function handleRefresh(platform: string) {
    await apiClient.post(`/channels/${channelId}/integrations/${platform}/refresh`);
    await reload();
  }

  async function handleDisconnect(platform: string) {
    if (!window.confirm(`Ngắt kết nối ${platform}?`)) return;
    await apiClient.delete(`/channels/${channelId}/integrations/${platform}`);
    await reload();
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-gray-800">Nền tảng nhúng</h3>
      {PLATFORMS.map((p) => {
        const integration = items.find((i) => i.platform === p.key);
        const isReauth = integration?.status === 'needs_reauth';
        return (
          <div
            key={p.key}
            className={`border rounded-lg p-3 flex items-center justify-between ${
              isReauth ? 'border-red-300 bg-red-50' : 'border-gray-200'
            }`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-800">{p.label}</span>
                {integration && (
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${expiryColor(integration.token_expires_at)}`}>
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
                {integration ? integration.display_name || integration.external_id : 'Chưa kết nối'}
              </div>
            </div>
            <div className="flex items-center gap-1">
              {!integration ? (
                <button
                  onClick={() => handleConnect(p.key)}
                  className="text-xs px-2 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1"
                >
                  <Plug size={12} /> Kết nối
                </button>
              ) : (
                <>
                  <button
                    onClick={() => handleRefresh(p.key)}
                    disabled={loading}
                    className="text-xs px-2 py-1 rounded border border-gray-300 hover:bg-gray-50 flex items-center gap-1"
                  >
                    <RefreshCw size={12} /> Refresh
                  </button>
                  <button
                    onClick={() => handleDisconnect(p.key)}
                    className="text-xs px-2 py-1 rounded border border-red-300 text-red-700 hover:bg-red-50 flex items-center gap-1"
                  >
                    <Unplug size={12} /> Ngắt
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
