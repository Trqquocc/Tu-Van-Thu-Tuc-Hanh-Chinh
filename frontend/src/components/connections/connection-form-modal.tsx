/**
 * Modal for creating or editing a Connection (FB or Zalo app entity).
 *
 * Create mode: shows platform selector + name + app_id + app_secret.
 *              After success shows webhook info dialog (FB only).
 * Edit mode:   platform disabled, name + app_secret only.
 */
import { useState } from 'react';
import { X, Copy, Check, ExternalLink } from 'lucide-react';
import {
  createConnection,
  updateConnection,
  type Connection,
  type CreateConnectionPayload,
  type UpdateConnectionPayload,
  type Platform,
} from '../../api/connections-api';

interface Props {
  connection?: Connection;
  onClose: () => void;
  onSaved: (c: Connection) => void;
}

interface WebhookInfo {
  webhook_url: string;
  verify_token: string;
}

// ---------- helpers ----------

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  required,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-gray-700">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="mt-1 w-full text-sm px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-400"
      />
    </label>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }
  return (
    <div>
      <p className="text-xs font-medium text-gray-700 mb-1">{label}</p>
      <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
        <code className="flex-1 text-xs text-gray-800 break-all font-mono">{value}</code>
        <button onClick={copy} title="Copy" className="shrink-0 text-gray-400 hover:text-blue-600">
          {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
        </button>
      </div>
    </div>
  );
}

// ---------- post-create webhook dialog (FB only) ----------

function WebhookInfoDialog({ info, onClose }: { info: WebhookInfo; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h3 className="text-base font-semibold text-gray-800">Kết nối tạo thành công — cấu hình webhook</h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <p className="text-sm text-gray-600">
            Dán các giá trị này vào{' '}
            <a
              href="https://developers.facebook.com/apps"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline inline-flex items-center gap-0.5"
            >
              Facebook App Dashboard <ExternalLink size={11} />
            </a>{' '}
            trong mục <strong>Messenger &rarr; Settings &rarr; Webhooks</strong>.
          </p>
          <CopyRow label="Callback URL (Webhook URL)" value={info.webhook_url} />
          <CopyRow label="Verify Token" value={info.verify_token} />
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-800">
            Lưu Verify Token lại — có thể xem lại trong trang chi tiết Kết nối.
          </div>
        </div>
        <div className="px-5 py-3 border-t flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- main modal ----------

export default function ConnectionFormModal({ connection, onClose, onSaved }: Props) {
  const isEdit = Boolean(connection);

  const [platform, setPlatform] = useState<Platform>(connection?.platform ?? 'facebook');
  const [name, setName] = useState(connection?.name ?? '');
  const [appId, setAppId] = useState(connection?.app_id ?? '');
  const [appSecret, setAppSecret] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [webhookInfo, setWebhookInfo] = useState<WebhookInfo | null>(null);

  async function handleSubmit() {
    if (!name.trim()) { setError('Tên kết nối là bắt buộc'); return; }
    if (!isEdit && !appId.trim()) { setError('App ID là bắt buộc'); return; }
    if (!isEdit && !appSecret.trim()) { setError('App Secret là bắt buộc'); return; }

    setSubmitting(true);
    setError(null);
    try {
      let saved: Connection;
      if (isEdit && connection) {
        const payload: UpdateConnectionPayload = {};
        if (name.trim() !== connection.name) payload.name = name.trim();
        if (appSecret.trim()) payload.app_secret = appSecret.trim();
        saved = await updateConnection(connection.id, payload);
        onSaved(saved);
        onClose();
      } else {
        const payload: CreateConnectionPayload = {
          platform,
          name: name.trim(),
          app_id: appId.trim(),
          app_secret: appSecret.trim(),
        };
        saved = await createConnection(payload);
        onSaved(saved);
        // Show webhook setup dialog for Facebook
        if (platform === 'facebook' && saved.webhook_url && saved.verify_token) {
          setWebhookInfo({ webhook_url: saved.webhook_url, verify_token: saved.verify_token });
        } else {
          onClose();
        }
      }
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Thao tác thất bại. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  if (webhookInfo) {
    return (
      <WebhookInfoDialog
        info={webhookInfo}
        onClose={() => { setWebhookInfo(null); onClose(); }}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h3 className="text-base font-semibold text-gray-800">
            {isEdit ? 'Chỉnh sửa Kết nối' : 'Thêm Kết nối'}
          </h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {error && (
            <div className="text-xs bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {/* Platform selector — create only */}
          <label className="block">
            <span className="text-xs font-medium text-gray-700">
              Nền tảng<span className="text-red-500 ml-0.5">*</span>
            </span>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as Platform)}
              disabled={isEdit}
              className="mt-1 w-full text-sm px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-400"
            >
              <option value="facebook">Facebook Messenger</option>
              <option value="zalo">Zalo OA</option>
            </select>
          </label>

          <Field
            label="Tên kết nối"
            value={name}
            onChange={setName}
            required
            placeholder="VD: App sản xuất chính"
          />

          <Field
            label="App ID"
            value={appId}
            onChange={setAppId}
            placeholder="123456789012345"
            required={!isEdit}
            disabled={isEdit}
          />
          {isEdit && (
            <p className="text-[11px] text-gray-400 -mt-2">App ID không thể thay đổi sau khi tạo.</p>
          )}

          <Field
            label={isEdit ? 'App Secret mới (để trống giữ nguyên)' : 'App Secret'}
            value={appSecret}
            onChange={setAppSecret}
            type="password"
            placeholder={isEdit ? '••••••••' : 'App Secret của bạn'}
            required={!isEdit}
          />
        </div>

        <div className="px-5 py-3 border-t flex justify-end gap-2">
          <button
            onClick={onClose}
            className="text-sm px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-50"
          >
            Hủy
          </button>
          <button
            disabled={submitting}
            onClick={handleSubmit}
            className="text-sm px-5 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo kết nối'}
          </button>
        </div>
      </div>
    </div>
  );
}
