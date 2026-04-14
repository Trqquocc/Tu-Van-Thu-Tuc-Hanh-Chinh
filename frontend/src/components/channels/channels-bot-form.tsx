import { useState, useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';

export interface BotFormData {
  name: string;
  avatar_url: string;
  coze_bot_id: string;
  personal_token: string;
}

interface Props {
  initialData?: Partial<BotFormData>;
  isEdit?: boolean;
  onSubmit: (data: BotFormData) => Promise<void>;
  onClose: () => void;
}

const EMPTY: BotFormData = { name: '', avatar_url: '', coze_bot_id: '', personal_token: '' };

// Modal form for adding or editing a Coze bot
export default function ChannelsBotForm({ initialData, isEdit, onSubmit, onClose }: Props) {
  const [form, setForm] = useState<BotFormData>({ ...EMPTY, ...initialData });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync form when initialData changes (e.g. opening edit for a different bot)
  useEffect(() => {
    setForm({ ...EMPTY, ...initialData });
    setError(null);
  }, [initialData]);

  function set(field: keyof BotFormData, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.coze_bot_id.trim()) {
      setError('Tên và Coze Bot ID là bắt buộc.');
      return;
    }
    if (!isEdit && !form.personal_token.trim()) {
      setError('Personal Token là bắt buộc khi tạo mới.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(form);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Lỗi lưu bot';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const inputCls =
    'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500';
  const labelCls = 'block text-xs font-medium text-gray-600 mb-1';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md bg-white rounded-xl shadow-xl p-6 mx-4">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-800">
            {isEdit ? 'Chỉnh sửa Bot' : 'Thêm Bot Coze'}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Name */}
          <div>
            <label className={labelCls}>Tên Bot *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="Ví dụ: Bot Hỗ trợ TTHC"
              className={inputCls}
            />
          </div>

          {/* Avatar URL */}
          <div>
            <label className={labelCls}>Avatar URL (tuỳ chọn)</label>
            <input
              type="text"
              value={form.avatar_url}
              onChange={(e) => set('avatar_url', e.target.value)}
              placeholder="https://..."
              className={inputCls}
            />
          </div>

          {/* Coze Bot ID */}
          <div>
            <label className={labelCls}>Coze Bot ID *</label>
            <input
              type="text"
              value={form.coze_bot_id}
              onChange={(e) => set('coze_bot_id', e.target.value)}
              placeholder="ID bot trên Coze platform"
              className={`${inputCls} font-mono`}
            />
          </div>

          {/* Personal Token */}
          <div>
            <label className={labelCls}>Personal Token {!isEdit && '*'}</label>
            <input
              type="password"
              value={form.personal_token}
              onChange={(e) => set('personal_token', e.target.value)}
              placeholder={isEdit ? 'Giữ nguyên token cũ' : 'pat_xxxxxxxx...'}
              className={inputCls}
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Huỷ
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {submitting && <Loader2 size={13} className="animate-spin" />}
              {isEdit ? 'Lưu thay đổi' : 'Thêm Bot'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
