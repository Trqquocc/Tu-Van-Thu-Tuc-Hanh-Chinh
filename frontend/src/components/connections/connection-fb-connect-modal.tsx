// FB connect modal — 2 tabs: OAuth and Manual.
// OAuth: uses a connection_id (preferred) or falls back to legacy facebook_app_id.
// Manual: supply page_id + page_access_token.
// Moved from channels/channels-fb-connect-modal.tsx; updated to use connections-api.
import { useState, useEffect } from 'react';
import { X, MessageCircle, HelpCircle, ExternalLink, AlertTriangle } from 'lucide-react';
import apiClient from '../../api/api-client';
import { listConnections, type Connection } from '../../api/connections-api';

interface Props {
  channelId: string;
  /** Pre-select a specific connection (when opened from connection detail page). */
  connectionId?: string;
  onClose: () => void;
  onConnected: () => void;
}

type Tab = 'oauth' | 'manual';

export default function ConnectionFbConnectModal({
  channelId,
  connectionId,
  onClose,
  onConnected,
}: Props) {
  const [tab, setTab] = useState<Tab>('oauth');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loadingConns, setLoadingConns] = useState(true);
  const [selectedConnId, setSelectedConnId] = useState(connectionId ?? '');
  const [mPageId, setMPageId] = useState('');
  const [mPageToken, setMPageToken] = useState('');
  const [showHelp, setShowHelp] = useState(false);

  // Sanitize token: strip whitespace, wrapping quotes, trailing newlines.
  // FB rejects tokens with leading/trailing junk with "Cannot parse access token".
  const cleanToken = mPageToken.trim().replace(/^["']|["']$/g, '');
  const tokenLooksValid = cleanToken.length === 0 || cleanToken.startsWith('EAA');

  useEffect(() => {
    listConnections('facebook')
      .then((list) => {
        const active = list.filter((c) => !c.status || c.status === 'active');
        setConnections(active);
        if (!connectionId && active.length > 0) setSelectedConnId(active[0].id);
      })
      .catch(() => setError('Không thể tải danh sách kết nối Facebook'))
      .finally(() => setLoadingConns(false));
  }, [connectionId]);

  async function startOAuth() {
    if (!selectedConnId) { setError('Vui lòng chọn kết nối Facebook'); return; }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiClient.post<{ redirect_url: string }>(
        `/channels/${channelId}/integrations/facebook/oauth-start`,
        { connection_id: selectedConnId },
      );
      window.location.href = res.data.redirect_url;
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Không bắt đầu được OAuth');
      setSubmitting(false);
    }
  }

  async function submitManual() {
    if (!selectedConnId || !mPageId || !mPageToken) {
      setError('Vui lòng điền đủ thông tin');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/channels/${channelId}/integrations/facebook/manual`, {
        connection_id: selectedConnId,
        page_id: mPageId.trim(),
        page_access_token: cleanToken,
      });
      onConnected();
      onClose();
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Kết nối thất bại');
    } finally {
      setSubmitting(false);
    }
  }

  const hasNoConns = !loadingConns && connections.length === 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div className="flex items-center gap-2">
            <MessageCircle size={18} className="text-blue-600" />
            <h3 className="text-base font-semibold text-gray-800">Kết nối Facebook Page</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        <div className="flex border-b">
          {(['oauth', 'manual'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 px-4 py-2.5 text-sm font-medium ${
                tab === t ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-600'
              }`}
            >
              {t === 'oauth' ? 'Đăng nhập Facebook' : 'Nhập thủ công'}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {error && (
            <div className="text-xs bg-red-50 border border-red-200 text-red-700 rounded px-2 py-1.5">
              {error}
            </div>
          )}

          {loadingConns ? (
            <p className="text-sm text-gray-400 text-center py-6">Đang tải...</p>
          ) : hasNoConns ? (
            <div className="text-center py-6">
              <p className="text-sm text-gray-600">
                Chưa có kết nối Facebook nào. Tạo kết nối trước để bắt đầu.
              </p>
            </div>
          ) : (
            <>
              {/* Connection selector — hidden if pre-selected and only one */}
              {!(connectionId && connections.length === 1) && (
                <label className="block">
                  <span className="text-xs font-medium text-gray-700">Kết nối Facebook</span>
                  <select
                    value={selectedConnId}
                    onChange={(e) => setSelectedConnId(e.target.value)}
                    className="mt-1 w-full text-sm px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {connections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.app_id})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {tab === 'oauth' && (
                <p className="text-xs text-gray-500">
                  Nhấn nút bên dưới để đăng nhập Facebook và chọn Page muốn kết nối.
                </p>
              )}

              {tab === 'manual' && (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs text-gray-500">
                      Dán thông tin Page từ Facebook Developer. Hệ thống tự verify token và đăng ký webhook.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowHelp((v) => !v)}
                      className="shrink-0 flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700"
                    >
                      <HelpCircle size={13} />
                      {showHelp ? 'Ẩn' : 'Hướng dẫn'}
                    </button>
                  </div>

                  {showHelp && <ManualHelpPanel />}

                  <Field label="Page ID" value={mPageId} onChange={setMPageId} placeholder="Vd: 101234567890123" />
                  <Field
                    label="Page Access Token"
                    value={mPageToken}
                    onChange={setMPageToken}
                    type="password"
                    placeholder="Bắt đầu bằng EAA..."
                  />
                  {!tokenLooksValid && (
                    <div className="flex items-start gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
                      <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                      <span>
                        Token thường bắt đầu bằng <code className="font-mono">EAA...</code>. Hãy kiểm tra lại —
                        bạn có thể đã dán nhầm App ID, App Secret hoặc User Token.
                      </span>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t flex justify-end gap-2">
          <button
            onClick={onClose}
            className="text-sm px-3 py-1.5 rounded border border-gray-300 hover:bg-gray-50"
          >
            Hủy
          </button>
          {!hasNoConns && !loadingConns && (
            <button
              disabled={submitting}
              onClick={tab === 'oauth' ? startOAuth : submitManual}
              className="text-sm px-3 py-1.5 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting
                ? 'Đang xử lý...'
                : tab === 'oauth'
                  ? 'Đăng nhập Facebook'
                  : 'Kết nối'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({
  label, value, onChange, type = 'text', placeholder,
}: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-gray-700">{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full text-sm px-2 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </label>
  );
}

// Inline help panel — giải thích cách lấy Page Access Token và các lỗi thường gặp.
// Hiển thị khi user bấm "Hướng dẫn" ở tab Nhập thủ công.
function ManualHelpPanel() {
  return (
    <div className="text-xs bg-blue-50 border border-blue-200 rounded-md p-3 space-y-3">
      <div>
        <div className="font-semibold text-blue-900 mb-1">Cách lấy Page Access Token</div>
        <ol className="list-decimal list-inside space-y-1 text-gray-700">
          <li>
            Mở{' '}
            <a
              href="https://developers.facebook.com/tools/explorer/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline inline-flex items-center gap-0.5"
            >
              Graph API Explorer
              <ExternalLink size={10} />
            </a>
          </li>
          <li>Chọn <b>App</b> đang cấu hình trong Kết nối</li>
          <li>
            Bấm <b>Get Token</b> → <b>Get User Access Token</b>, tick các quyền:
            <div className="mt-1 flex flex-wrap gap-1">
              {['pages_show_list', 'pages_messaging', 'pages_manage_metadata', 'pages_read_engagement'].map((p) => (
                <code key={p} className="font-mono bg-white border border-blue-200 rounded px-1 py-0.5 text-[10px]">
                  {p}
                </code>
              ))}
            </div>
          </li>
          <li>Dropdown lại → <b>Get Page Access Token</b> → chọn Page</li>
          <li>
            Copy token hiển thị (dài ~200 ký tự, bắt đầu bằng <code className="font-mono">EAA...</code>)
          </li>
          <li>Dán vào ô bên dưới — <b>không</b> kèm dấu nháy, không khoảng trắng</li>
        </ol>
      </div>

      <div>
        <div className="font-semibold text-blue-900 mb-1">Lỗi thường gặp</div>
        <ul className="list-disc list-inside space-y-0.5 text-gray-700">
          <li>Dán nhầm <b>App ID / App Secret / User Token / Page ID</b> vào ô token</li>
          <li>Token có dấu nháy <code className="font-mono">"..."</code>, xuống dòng, khoảng trắng đầu/cuối</li>
          <li>Token bị cắt do copy thiếu ký tự</li>
          <li>Token từ Graph API Explorer hết phiên (chỉ sống 1–2 giờ) — lấy lại token mới</li>
          <li>App chưa được cấp quyền <code className="font-mono">pages_messaging</code> (cần App Review nếu dùng ngoài)</li>
        </ul>
      </div>

      <div className="pt-1 border-t border-blue-200">
        <div className="font-semibold text-blue-900 mb-1">Kiểm tra nhanh</div>
        <p className="text-gray-700 mb-1">Dán lệnh sau vào terminal, thay <code className="font-mono">TOKEN</code>:</p>
        <pre className="bg-white border border-blue-200 rounded px-2 py-1 text-[10px] font-mono overflow-x-auto">
{`curl "https://graph.facebook.com/v19.0/me?access_token=TOKEN"`}
        </pre>
        <p className="text-gray-600 mt-1">
          Phải trả về <code className="font-mono">{'{"name": "...", "id": "..."}'}</code>. Nếu lỗi thì token sai.
        </p>
      </div>
    </div>
  );
}
