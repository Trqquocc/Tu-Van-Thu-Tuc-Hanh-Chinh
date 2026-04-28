/**
 * Security settings tab:
 * - Personal: enable/disable 2FA (TOTP) + show recovery codes once
 * - Admin only: system-wide "require 2FA for all users" toggle
 */
import { useEffect, useState } from 'react';
import apiClient from '../../api/api-client';
import { useAuth } from '../../contexts/auth-context';

interface SetupData { secret: string; otpauth_uri: string; }

export default function SettingsSecurityTab() {
  const { currentAgent } = useAuth();
  const isAdmin = currentAgent?.role === 'admin' || currentAgent?.role === 'super_admin';

  // Personal 2FA
  const [enabled, setEnabled] = useState<boolean>(!!currentAgent?.totp_enabled);
  const [setupData, setSetupData] = useState<SetupData | null>(null);
  const [code, setCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [disablePwd, setDisablePwd] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // System setting
  const [requireAll, setRequireAll] = useState(false);
  const [sysLoaded, setSysLoaded] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    apiClient.get<{ require_2fa_all: boolean }>('/settings/security')
      .then((r) => { setRequireAll(r.data.require_2fa_all); setSysLoaded(true); })
      .catch(() => setSysLoaded(true));
  }, [isAdmin]);

  async function startSetup() {
    setErr(null); setMsg(null); setLoading(true);
    try {
      const res = await apiClient.post<SetupData>('/auth/2fa/setup');
      setSetupData(res.data);
    } catch {
      setErr('Không thể khởi tạo 2FA');
    } finally { setLoading(false); }
  }

  async function confirmEnable() {
    setErr(null); setLoading(true);
    try {
      const res = await apiClient.post<{ recovery_codes: string[] }>('/auth/2fa/enable', { code: code.trim() });
      setRecoveryCodes(res.data.recovery_codes);
      setEnabled(true);
      setSetupData(null);
      setCode('');
      setMsg('Đã bật 2FA thành công');
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { detail?: string } } };
      setErr(ax.response?.data?.detail ?? 'Mã xác thực không đúng');
    } finally { setLoading(false); }
  }

  async function disable() {
    setErr(null); setLoading(true);
    try {
      await apiClient.post('/auth/2fa/disable', {
        password: disablePwd,
        code: disableCode.trim() || undefined,
      });
      setEnabled(false);
      setDisablePwd(''); setDisableCode('');
      setMsg('Đã tắt 2FA');
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { detail?: string } } };
      setErr(ax.response?.data?.detail ?? 'Không thể tắt 2FA');
    } finally { setLoading(false); }
  }

  async function toggleRequireAll(next: boolean) {
    setErr(null); setLoading(true);
    try {
      const res = await apiClient.patch<{ require_2fa_all: boolean }>('/settings/security', { require_2fa_all: next });
      setRequireAll(res.data.require_2fa_all);
      setMsg(next ? 'Đã bật bắt buộc 2FA cho toàn bộ user' : 'Đã tắt bắt buộc 2FA');
    } catch {
      setErr('Không thể cập nhật cài đặt');
    } finally { setLoading(false); }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <h2 className="text-base font-bold text-gray-900">Bảo mật</h2>

      {msg && <div className="px-4 py-2 rounded bg-green-50 border border-green-200 text-green-700 text-sm">{msg}</div>}
      {err && <div className="px-4 py-2 rounded bg-red-50 border border-red-200 text-red-700 text-sm">{err}</div>}

      {/* Personal 2FA */}
      <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Xác thực 2 bước (2FA)</h3>
            <p className="text-xs text-gray-500 mt-1">Sử dụng Google Authenticator hoặc tương đương.</p>
          </div>
          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${enabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
            {enabled ? 'Đang bật' : 'Chưa bật'}
          </span>
        </div>

        {!enabled && !setupData && (
          <button
            onClick={startSetup}
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold disabled:opacity-60"
          >
            Bật 2FA
          </button>
        )}

        {!enabled && setupData && (
          <div className="space-y-3">
            <div className="flex justify-center">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(setupData.otpauth_uri)}`}
                alt="QR 2FA" width={200} height={200}
                className="border border-gray-200 rounded"
              />
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded p-2 text-xs">
              <div className="text-gray-500 mb-1">Bí mật (nhập thủ công nếu cần):</div>
              <code className="break-all font-mono text-gray-800">{setupData.secret}</code>
            </div>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Mã 6 số"
              className="w-full px-3 py-2 rounded border border-gray-300 text-center tracking-[0.3em] font-mono"
            />
            <button onClick={confirmEnable} disabled={loading} className="w-full py-2 rounded bg-primary text-white font-semibold disabled:opacity-60">
              Xác nhận & bật
            </button>
          </div>
        )}

        {enabled && recoveryCodes && (
          <div className="mb-4">
            <p className="text-sm font-semibold text-gray-900 mb-1">Mã khôi phục (lưu ngay):</p>
            <div className="bg-gray-50 border border-gray-200 rounded p-3 grid grid-cols-2 gap-2">
              {recoveryCodes.map((c) => <code key={c} className="text-xs font-mono">{c}</code>)}
            </div>
          </div>
        )}

        {enabled && (
          <div className="space-y-2 border-t border-gray-100 pt-4 mt-4">
            <p className="text-sm font-semibold text-gray-700">Tắt 2FA</p>
            <input
              type="password"
              value={disablePwd}
              onChange={(e) => setDisablePwd(e.target.value)}
              placeholder="Mật khẩu hiện tại"
              className="w-full px-3 py-2 rounded border border-gray-300 text-sm"
            />
            <input
              type="text"
              value={disableCode}
              onChange={(e) => setDisableCode(e.target.value)}
              placeholder="Mã 6 số hoặc mã khôi phục"
              className="w-full px-3 py-2 rounded border border-gray-300 text-sm font-mono"
            />
            <button
              onClick={disable}
              disabled={loading || !disablePwd}
              className="px-4 py-2 rounded bg-red-600 text-white text-sm font-semibold disabled:opacity-60"
            >
              Tắt 2FA
            </button>
          </div>
        )}
      </section>

      {/* Admin: system-wide enforcement */}
      {isAdmin && (
        <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
          <h3 className="text-sm font-bold text-gray-900 mb-1">Chính sách hệ thống</h3>
          <p className="text-xs text-gray-500 mb-4">Chỉ quản trị viên có thể thay đổi.</p>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={requireAll}
              disabled={!sysLoaded || loading}
              onChange={(e) => toggleRequireAll(e.target.checked)}
              className="mt-1"
            />
            <div>
              <div className="text-sm font-semibold text-gray-900">Bắt buộc 2FA cho toàn bộ user</div>
              <div className="text-xs text-gray-500">
                Khi bật, mọi user chưa thiết lập 2FA sẽ bị buộc thiết lập ở lần đăng nhập kế tiếp. User đã bật sẽ không thể tự tắt.
              </div>
            </div>
          </label>
        </section>
      )}
    </div>
  );
}
