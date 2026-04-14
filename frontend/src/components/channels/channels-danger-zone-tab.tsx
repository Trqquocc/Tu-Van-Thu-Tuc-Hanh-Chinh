import { useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';

interface Props {
  onDelete: () => void;
}

export default function ChannelsDangerZoneTab({ onDelete }: Props) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const CONFIRM_PHRASE = 'XÓA KÊNH';

  async function handleDelete() {
    if (confirmText !== CONFIRM_PHRASE) return;
    setDeleting(true);
    try {
      await onDelete();
      setConfirmOpen(false);
      setConfirmText('');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
        <AlertTriangle size={20} className="text-red-500 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-semibold text-red-700">Vùng nguy hiểm</p>
          <p className="text-xs text-red-500 mt-1">
            Các hành động trong mục này không thể hoàn tác. Hãy thận trọng trước khi thực hiện.
          </p>
        </div>
      </div>

      <section className="p-4 border border-red-200 rounded-xl bg-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-800">Xóa kênh</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Xóa vĩnh viễn kênh này và tất cả dữ liệu liên quan.
            </p>
          </div>
          <button
            onClick={() => setConfirmOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 transition-colors"
          >
            <Trash2 size={15} />
            Xóa kênh
          </button>
        </div>
      </section>

      {confirmOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <AlertTriangle size={20} className="text-red-600" />
              </div>
              <h3 className="text-base font-bold text-slate-800">Xác nhận xóa kênh</h3>
            </div>
            <p className="text-sm text-slate-600 mb-4">
              Hành động này sẽ xóa vĩnh viễn kênh và không thể khôi phục. Gõ{' '}
              <span className="font-mono font-bold text-red-600">{CONFIRM_PHRASE}</span>{' '}
              để xác nhận.
            </p>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={CONFIRM_PHRASE}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-red-500 mb-4 font-mono"
            />
            <div className="flex gap-3">
              <button
                onClick={handleDelete}
                disabled={confirmText !== CONFIRM_PHRASE || deleting}
                className="flex-1 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {deleting ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
              </button>
              <button
                onClick={() => { setConfirmOpen(false); setConfirmText(''); }}
                className="flex-1 py-2 bg-white text-slate-600 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
