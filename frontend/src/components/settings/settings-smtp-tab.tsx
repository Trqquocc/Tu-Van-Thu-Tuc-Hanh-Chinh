// Settings SMTP tab — configure outbound SMTP for system alerts (token expiry, etc.).
import { useCallback, useEffect, useState } from 'react';
import apiClient from '../../api/api-client';

interface SmtpState {
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  smtp_from: string;
  smtp_admin_to: string;
  has_password: boolean;
}

const EMPTY: SmtpState = {
  smtp_host: '',
  smtp_port: 587,
  smtp_user: '',
  smtp_from: '',
  smtp_admin_to: '',
  has_password: false,
};

export default function SettingsSmtpTab() {
  const [state, setState] = useState<SmtpState>(EMPTY);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await apiClient.get<SmtpState>('/settings/smtp');
      setState({ ...EMPTY, ...r.data });
    } catch {
      setState(EMPTY);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSave() {
    setLoading(true);
    setStatus(null);
    try {
      const body: Record<string, unknown> = {
        smtp_host: state.smtp_host || null,
        smtp_port: Number(state.smtp_port) || 587,
        smtp_user: state.smtp_user || null,
        smtp_from: state.smtp_from || null,
        smtp_admin_to: state.smtp_admin_to || null,
      };
      if (password) body.smtp_password = password;
      await apiClient.put('/settings/smtp', body);
      setPassword('');
      setStatus('Đã lưu.');
      await load();
    } catch (e: any) {
      setStatus(`Lỗi: ${e?.message ?? 'unknown'}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleTest() {
    setLoading(true);
    setStatus(null);
    try {
      const r = await apiClient.post<{ sent: boolean }>('/settings/smtp/test');
      setStatus(r.data.sent ? 'Email test đã gửi.' : 'Gửi thất bại — xem log backend.');
    } catch (e: any) {
      setStatus(`Lỗi: ${e?.message ?? 'unknown'}`);
    } finally {
      setLoading(false);
    }
  }

  function field(label: string, key: keyof SmtpState, type = 'text') {
    return (
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
        <input
          type={type}
          value={String(state[key] ?? '')}
          onChange={(e) => setState({ ...state, [key]: type === 'number' ? Number(e.target.value) : e.target.value })}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </div>
    );
  }

  return (
    <div className="max-w-xl space-y-4">
      <h2 className="text-base font-bold text-gray-900">SMTP & Cảnh báo</h2>
      <p className="text-xs text-gray-500">
        Cấu hình SMTP để gửi email cảnh báo khi token Facebook/Zalo sắp hết hạn hoặc refresh thất bại.
        Nếu không cấu hình, hệ thống chỉ cảnh báo trong ứng dụng (in-app) và ghi log.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {field('SMTP Host', 'smtp_host')}
        {field('SMTP Port', 'smtp_port', 'number')}
      </div>
      {field('Username', 'smtp_user')}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">
          Password {state.has_password && <span className="text-green-600">(đã lưu — để trống nếu không đổi)</span>}
        </label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </div>
      {field('From address', 'smtp_from')}
      {field('Admin email (nhận cảnh báo)', 'smtp_admin_to')}

      <div className="flex items-center gap-2 pt-2">
        <button
          onClick={handleSave}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          Lưu cấu hình
        </button>
        <button
          onClick={handleTest}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
        >
          Gửi email test
        </button>
        {status && <span className="text-xs text-gray-600 ml-2">{status}</span>}
      </div>
    </div>
  );
}
