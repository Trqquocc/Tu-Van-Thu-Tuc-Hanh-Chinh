/**
 * Webhook config card shown on the Connection detail page.
 * - Facebook: callback URL (copy), verify token (masked/copy), regenerate button,
 *   webhook_subscribed badge.
 * - Zalo: webhook URL (copy), OA Secret Key instruction, webhook_subscribed badge.
 */
import { useState } from 'react';
import { Copy, Check, RefreshCw, ExternalLink, Eye, EyeOff, Save } from 'lucide-react';
import { regenerateVerifyToken, updateConnection, type Connection } from '../../api/connections-api';

interface Props {
  connection: Connection;
  onTokenRegenerated: (token: string) => void;
  onConnectionUpdated?: (conn: Connection) => void;
}

function CopyField({ label, value, masked }: { label: string; value: string; masked?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(false);

  function copy() {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const display = masked && !revealed ? '••••••••••••••••' : value;

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500 w-28 shrink-0">{label}</span>
      <code className="flex-1 text-xs px-2 py-1 bg-gray-50 border border-gray-200 rounded truncate text-gray-700 font-mono">
        {display}
      </code>
      {masked && (
        <button
          onClick={() => setRevealed((v) => !v)}
          className="p-1 rounded hover:bg-gray-100 text-gray-400"
          title={revealed ? 'Ẩn' : 'Hiện'}
        >
          {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
        </button>
      )}
      <button onClick={copy} className="p-1 rounded hover:bg-gray-100 text-gray-400" title="Copy">
        {copied ? <Check size={13} className="text-green-600" /> : <Copy size={13} />}
      </button>
    </div>
  );
}

export default function ConnectionWebhookSection({ connection, onTokenRegenerated, onConnectionUpdated }: Props) {
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);
  const [oaSecret, setOaSecret] = useState('');
  const [savingOa, setSavingOa] = useState(false);
  const [oaSaveMsg, setOaSaveMsg] = useState<string | null>(null);

  async function handleSaveOaSecret() {
    if (!oaSecret.trim()) return;
    setSavingOa(true);
    setOaSaveMsg(null);
    try {
      const updated = await updateConnection(connection.id, { oa_secret_key: oaSecret.trim() });
      setOaSaveMsg('Đã lưu OA Secret Key');
      setOaSecret('');
      onConnectionUpdated?.(updated);
      setTimeout(() => setOaSaveMsg(null), 3000);
    } catch (e: any) {
      setOaSaveMsg(e?.response?.data?.detail || 'Lưu thất bại');
    } finally {
      setSavingOa(false);
    }
  }

  async function handleRegenerate() {
    if (!window.confirm('Tạo lại Verify Token? Webhook hiện tại sẽ không xác thực được cho đến khi bạn cập nhật giá trị mới trong Facebook App Dashboard.')) return;
    setRegenerating(true);
    setRegenError(null);
    try {
      const result = await regenerateVerifyToken(connection.id);
      onTokenRegenerated(result.verify_token);
    } catch (e: any) {
      setRegenError(e?.response?.data?.detail || 'Tạo lại token thất bại');
    } finally {
      setRegenerating(false);
    }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
      <h2 className="text-sm font-semibold text-gray-700">Cấu hình Webhook</h2>

      {connection.platform === 'zalo' ? (
        <>
          {connection.webhook_url && (
            <CopyField label="Webhook URL" value={connection.webhook_url} />
          )}

          <div className="flex items-center gap-2 pt-1">
            <span className="text-xs text-gray-500 w-28 shrink-0">Trạng thái</span>
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                connection.webhook_subscribed
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {connection.webhook_subscribed ? 'Đã kết nối' : 'Chưa kết nối'}
            </span>
          </div>

          <div className="pt-1">
            <a
              href={`https://developers.zalo.me/app/${connection.app_id}/webhook`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
            >
              Mở Zalo for Developers <ExternalLink size={11} />
            </a>
          </div>

          {/* OA Secret Key input */}
          <div className="pt-2 space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 w-28 shrink-0">OA Secret Key</span>
              {connection.oa_secret_set ? (
                <span className="text-xs text-emerald-600 font-medium">Đã cấu hình</span>
              ) : (
                <span className="text-xs text-amber-600 font-medium">Chưa cấu hình</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={oaSecret}
                onChange={(e) => setOaSecret(e.target.value)}
                placeholder="Dán OA Secret Key từ Zalo Developer Console"
                className="flex-1 text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-400"
              />
              <button
                onClick={handleSaveOaSecret}
                disabled={savingOa || !oaSecret.trim()}
                className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Save size={12} />
                Lưu
              </button>
            </div>
            {oaSaveMsg && (
              <p className={`text-xs ${oaSaveMsg.includes('thất bại') ? 'text-red-600' : 'text-emerald-600'}`}>
                {oaSaveMsg}
              </p>
            )}
          </div>

          <div className="bg-sky-50 border border-sky-100 rounded-lg px-3 py-2 text-xs text-sky-700 space-y-1">
            <p>
              1. Dán <strong>Webhook URL</strong> vào mục Webhook trong Zalo App Dashboard.
            </p>
            <p>
              2. Copy <strong>OA Secret Key</strong> từ trang Webhook trên Zalo Developer Console và dán vào ô trên.
            </p>
            <p>
              OA Secret Key dùng để xác thực tin nhắn webhook (khác với App Secret dùng cho OAuth).
            </p>
          </div>
        </>
      ) : (
        <>
          {connection.webhook_url && (
            <CopyField label="Callback URL" value={connection.webhook_url} />
          )}

          {connection.verify_token && (
            <CopyField label="Verify Token" value={connection.verify_token} masked />
          )}

          <div className="flex items-center gap-2 pt-1">
            <span className="text-xs text-gray-500 w-28 shrink-0">Webhook subscribed</span>
            {(() => {
              // Effective subscription: either the verify GET landed OR at
              // least one channel is actively linked (which implies the
              // Page/OA webhook is working since messages wouldn't flow
              // otherwise).
              const ok =
                connection.webhook_subscribed || connection.channel_count > 0;
              return (
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                    ok
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {ok ? 'Đã đăng ký' : 'Chưa đăng ký'}
                </span>
              );
            })()}
          </div>

          <div className="pt-1 flex items-center gap-3">
            <button
              onClick={handleRegenerate}
              disabled={regenerating}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw size={12} className={regenerating ? 'animate-spin' : ''} />
              Tạo lại Verify Token
            </button>
            <a
              href="https://developers.facebook.com/apps"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
            >
              Mở Facebook App Dashboard <ExternalLink size={11} />
            </a>
          </div>

          {regenError && (
            <p className="text-xs text-red-600">{regenError}</p>
          )}

          <div className="bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 text-xs text-blue-700">
            Dán <strong>Callback URL</strong> và <strong>Verify Token</strong> vào mục{' '}
            <strong>Messenger &rarr; Settings &rarr; Webhooks</strong> trong Facebook App Dashboard.
          </div>
        </>
      )}
    </div>
  );
}
