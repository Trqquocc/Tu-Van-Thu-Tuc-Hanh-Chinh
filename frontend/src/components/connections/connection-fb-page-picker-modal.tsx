// FB page picker modal — opened when ?fb_pick=<pending_id> is in the URL after
// the OAuth callback. Lists pages from the pending session, lets the user pick
// one, then POSTs to /facebook/select-page which creates the integration.
// Moved from channels/channels-fb-page-picker-modal.tsx; no logic changes.
import { useEffect, useState } from 'react';
import { X, MessageCircle, CheckCircle2 } from 'lucide-react';
import apiClient from '../../api/api-client';

interface Page {
  id: string;
  name: string;
  picture: string | null;
}

interface PendingResponse {
  pending_id: string;
  channel_id: string;
  expires_at: string;
  pages: Page[];
}

interface Props {
  pendingId: string;
  onClose: () => void;
  onConnected: () => void;
}

export default function ConnectionFbPagePickerModal({ pendingId, onClose, onConnected }: Props) {
  const [data, setData] = useState<PendingResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiClient
      .get<PendingResponse>(`/channels/oauth/facebook/pending/${pendingId}`)
      .then((r) => setData(r.data))
      .catch((e) => {
        setError(
          e?.response?.status === 404
            ? 'Phiên kết nối đã hết hạn, vui lòng kết nối lại.'
            : e?.response?.data?.detail || 'Không tải được danh sách Page',
        );
      });
  }, [pendingId]);

  async function submit() {
    if (!data || !selectedId) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post(
        `/channels/${data.channel_id}/integrations/facebook/select-page`,
        { pending_id: data.pending_id, page_id: selectedId },
      );
      onConnected();
      onClose();
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Kết nối thất bại');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div className="flex items-center gap-2">
            <MessageCircle size={18} className="text-blue-600" />
            <h3 className="text-base font-semibold text-gray-800">Chọn Facebook Page</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
          {error && (
            <div className="text-xs bg-red-50 border border-red-200 text-red-700 rounded px-2 py-1.5">
              {error}
            </div>
          )}
          {!data && !error && <div className="text-xs text-gray-500">Đang tải...</div>}
          {data && data.pages.length === 0 && (
            <div className="text-xs text-gray-500">Tài khoản này không quản lý Page nào.</div>
          )}
          {data?.pages.map((p) => {
            const active = selectedId === p.id;
            return (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border text-left ${
                  active ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                {p.picture ? (
                  <img src={p.picture} alt="" className="w-9 h-9 rounded-full" />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-gray-200" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-800 truncate">{p.name}</div>
                  <div className="text-[11px] text-gray-500 truncate">ID: {p.id}</div>
                </div>
                {active && <CheckCircle2 size={18} className="text-blue-600" />}
              </button>
            );
          })}
        </div>
        <div className="px-5 py-3 border-t flex justify-end gap-2">
          <button
            onClick={onClose}
            className="text-sm px-3 py-1.5 rounded border border-gray-300 hover:bg-gray-50"
          >
            Hủy
          </button>
          <button
            disabled={!selectedId || submitting}
            onClick={submit}
            className="text-sm px-3 py-1.5 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Đang kết nối...' : 'Kết nối Page này'}
          </button>
        </div>
      </div>
    </div>
  );
}
