/**
 * OAuth / connect card on the Connection detail page.
 * Shows "Connect Page/OA" button that opens the FB connect modal.
 * For Zalo: prompts for app_id/secret then redirects (same as current channels flow).
 */
import { useState } from 'react';
import { Plug } from 'lucide-react';
import apiClient from '../../api/api-client';
import ConnectionFbConnectModal from './connection-fb-connect-modal';
import ConnectionFbPagePickerModal from './connection-fb-page-picker-modal';
import type { Connection } from '../../api/connections-api';

interface Props {
  connection: Connection;
  /** Channel to bind the integration to. Required for connect flow. */
  channelId: string | null;
  /** Called after a page/OA is successfully linked. */
  onLinked: () => void;
}

export default function ConnectionOAuthSection({ connection, channelId, onLinked }: Props) {
  const [showFbModal, setShowFbModal] = useState(false);
  const [fbPickPendingId, setFbPickPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleConnectZalo() {
    if (!channelId) { setError('Chưa chọn kênh để liên kết'); return; }
    setError(null);
    try {
      const res = await apiClient.post<{ redirect_url: string }>(
        `/channels/${channelId}/integrations/zalo/oauth-start`,
        { connection_id: connection.id },
      );
      window.location.href = res.data.redirect_url;
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Không bắt đầu được OAuth Zalo');
    }
  }

  function handleConnect() {
    if (!channelId) { setError('Chưa chọn kênh để liên kết'); return; }
    setError(null);
    if (connection.platform === 'facebook') {
      setShowFbModal(true);
    } else {
      handleConnectZalo();
    }
  }

  const platformLabel = connection.platform === 'facebook' ? 'Facebook Page' : 'Zalo OA';

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
      <h2 className="text-sm font-semibold text-gray-700">Liên kết kênh</h2>

      <div className="space-y-1 text-xs text-gray-500">
        <div className="flex items-center gap-2">
          <span className="w-28 shrink-0">Client ID (App ID)</span>
          <code className="font-mono text-gray-700">{connection.app_id}</code>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-28 shrink-0">Client Secret</span>
          <span className="text-gray-500">{connection.app_secret_set ? '••••••••' : 'Chưa đặt'}</span>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2 py-1.5">
          {error}
        </p>
      )}

      <button
        onClick={handleConnect}
        className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
      >
        <Plug size={14} />
        Kết nối {platformLabel}
      </button>

      {showFbModal && channelId && (
        <ConnectionFbConnectModal
          channelId={channelId}
          connectionId={connection.id}
          onClose={() => setShowFbModal(false)}
          onConnected={() => { setShowFbModal(false); onLinked(); }}
        />
      )}

      {fbPickPendingId && channelId && (
        <ConnectionFbPagePickerModal
          pendingId={fbPickPendingId}
          onClose={() => setFbPickPendingId(null)}
          onConnected={() => { setFbPickPendingId(null); onLinked(); }}
        />
      )}
    </div>
  );
}
