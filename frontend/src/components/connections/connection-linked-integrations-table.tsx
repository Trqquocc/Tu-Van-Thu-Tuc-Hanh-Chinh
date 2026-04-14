/**
 * Table of channel integrations linked to a Connection.
 * Each row: channel name, external_id (page/OA), status, token expiry, last msg, disconnect.
 */
import { useState } from 'react';
import { Unplug, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../api/api-client';
import type { LinkedIntegration } from '../../api/connections-api';

interface Props {
  integrations: LinkedIntegration[];
  onDisconnected: () => void;
}

function expiryColor(expires_at: string | null): string {
  if (!expires_at) return 'bg-gray-100 text-gray-600';
  const ms = new Date(expires_at).getTime() - Date.now();
  if (ms <= 0) return 'bg-red-100 text-red-700';
  const hours = ms / 3_600_000;
  if (hours < 24) return 'bg-orange-100 text-orange-700';
  return 'bg-green-100 text-green-700';
}

function expiryLabel(expires_at: string | null): string {
  if (!expires_at) return 'Không hạn';
  const ms = new Date(expires_at).getTime() - Date.now();
  if (ms <= 0) return 'Hết hạn';
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 24) return `Còn ${Math.floor(hours / 24)}d`;
  return `Còn ${hours}h`;
}

function formatDateTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function ConnectionLinkedIntegrationsTable({ integrations, onDisconnected }: Props) {
  const navigate = useNavigate();
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);

  async function handleDisconnect(item: LinkedIntegration) {
    const label = item.display_name || item.external_id;
    if (!window.confirm(`Ngắt kết nối "${label}" khỏi kênh này?`)) return;
    setDisconnectingId(item.integration_id);
    try {
      // Backend disconnect route is platform-based: DELETE /channels/{id}/integrations/{platform}
      await apiClient.delete(
        `/channels/${item.channel_id}/integrations/${item.platform}`,
      );
      onDisconnected();
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Ngắt kết nối thất bại');
    } finally {
      setDisconnectingId(null);
    }
  }

  if (integrations.length === 0) {
    return (
      <p className="text-sm text-gray-400">
        Chưa có kênh nào liên kết với kết nối này. Nhấn "Kết nối" ở trên để bắt đầu.
      </p>
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50 text-left">
            <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Kênh</th>
            <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Page / OA</th>
            <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Trạng thái</th>
            <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Token</th>
            <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tin nhắn cuối</th>
            <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {integrations.map((item) => (
            <tr key={item.integration_id} className="hover:bg-gray-50 transition-colors">
              <td className="px-4 py-3">
                <button
                  onClick={() => navigate(`/channels`)}
                  className="text-blue-600 hover:underline inline-flex items-center gap-1 text-xs"
                >
                  {item.channel_name || item.channel_id}
                  <ExternalLink size={11} />
                </button>
              </td>
              <td className="px-4 py-3">
                <div className="font-medium text-gray-800 text-xs">{item.display_name || '—'}</div>
                <div className="font-mono text-[11px] text-gray-400">{item.external_id}</div>
              </td>
              <td className="px-4 py-3">
                <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${
                  item.status === 'active'
                    ? 'bg-emerald-50 text-emerald-700'
                    : item.status === 'needs_reauth'
                      ? 'bg-red-50 text-red-700'
                      : 'bg-gray-100 text-gray-500'
                }`}>
                  {item.status === 'active' ? 'Hoạt động' : item.status === 'needs_reauth' ? 'Cần kết nối lại' : item.status}
                </span>
              </td>
              <td className="px-4 py-3">
                <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${expiryColor(item.token_expires_at)}`}>
                  {expiryLabel(item.token_expires_at)}
                </span>
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">{formatDateTime(item.last_message_at)}</td>
              <td className="px-4 py-3 text-right">
                <button
                  onClick={() => handleDisconnect(item)}
                  disabled={disconnectingId === item.integration_id}
                  title="Ngắt kết nối"
                  className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-40"
                >
                  <Unplug size={14} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
