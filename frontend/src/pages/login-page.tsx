import React, { useState } from 'react';
import { useAuth } from '../contexts/auth-context';
import apiClient from '../api/api-client';

type LoginTab = 'email' | 'phone';
type Step = 'credentials' | 'otp' | 'setup';

interface SetupData {
  secret: string;
  otpauth_uri: string;
}

export default function LoginPage() {
  const { login, completeAccessToken } = useAuth();
  const [tab, setTab] = useState<LoginTab>('email');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 2FA flow state
  const [step, setStep] = useState<Step>('credentials');
  const [tempToken, setTempToken] = useState<string>('');
  const [code, setCode] = useState('');
  const [setupData, setSetupData] = useState<SetupData | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  async function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError('Vui lòng nhập đầy đủ thông tin đăng nhập.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await login(identifier, password);
      if (result.kind === 'requires_2fa') {
        setTempToken(result.temp_token);
        setStep('otp');
      } else if (result.kind === 'must_setup_2fa') {
        setTempToken(result.temp_token);
        // Fetch QR
        const res = await apiClient.post<SetupData>('/auth/2fa/setup-from-temp', null, {
          params: { temp_token: result.temp_token },
        });
        setSetupData(res.data);
        setStep('setup');
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number } };
      const status = axiosErr.response?.status;
      if (status === 401 || status === 400) {
        setError('Thông tin đăng nhập không đúng. Vui lòng kiểm tra lại.');
      } else {
        setError(`Lỗi đăng nhập (HTTP ${status ?? 'network'}). Vui lòng thử lại.`);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify2FA(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.post<{ access_token: string }>('/auth/login/verify-2fa', {
        temp_token: tempToken,
        code: code.trim(),
      });
      await completeAccessToken(res.data.access_token);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { detail?: string } } };
      setError(axiosErr.response?.data?.detail ?? 'Mã xác thực không đúng');
    } finally {
      setLoading(false);
    }
  }

  async function handleEnableFromSetup(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.post<{ access_token: string; recovery_codes: string[] }>(
        '/auth/2fa/enable-from-temp',
        { code: code.trim() },
        { params: { temp_token: tempToken } }
      );
      setRecoveryCodes(res.data.recovery_codes);
      // Delay nav so user can copy recovery codes
      (window as unknown as { __pendingToken?: string }).__pendingToken = res.data.access_token;
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setError(axiosErr.response?.data?.detail ?? 'Mã xác thực không đúng');
    } finally {
      setLoading(false);
    }
  }

  async function finishSetupContinue() {
    const t = (window as unknown as { __pendingToken?: string }).__pendingToken;
    if (t) await completeAccessToken(t);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-600 via-blue-700 to-slate-900 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center mx-auto mb-4">
            <span className="text-white text-2xl font-extrabold">T</span>
          </div>
          <h1 className="text-2xl font-bold text-white">Tư vấn TTHC</h1>
          <p className="text-blue-200 text-sm mt-1">Hệ thống tư vấn thủ tục hành chính TP. Đà Nẵng</p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8">
          {error && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          {step === 'credentials' && (
            <>
              <div className="flex rounded-lg bg-gray-100 p-1 mb-6">
                <button
                  type="button"
                  onClick={() => { setTab('email'); setIdentifier(''); setError(null); }}
                  className={['flex-1 py-2 text-sm font-semibold rounded-md transition-all', tab === 'email' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'].join(' ')}
                >Email</button>
                <button
                  type="button"
                  onClick={() => { setTab('phone'); setIdentifier(''); setError(null); }}
                  className={['flex-1 py-2 text-sm font-semibold rounded-md transition-all', tab === 'phone' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'].join(' ')}
                >Số điện thoại</button>
              </div>

              <form onSubmit={handleCredentialsSubmit} noValidate>
                <div className="mb-4">
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                    {tab === 'email' ? 'Email' : 'Số điện thoại'}
                  </label>
                  <input
                    type={tab === 'email' ? 'email' : 'tel'}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    disabled={loading}
                    autoFocus
                    placeholder={tab === 'email' ? 'agent@danang.gov.vn' : '0901 234 567'}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div className="mb-6">
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Mật khẩu</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-lg bg-primary hover:bg-primary-dark text-white text-sm font-bold disabled:opacity-60"
                >
                  {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
                </button>
              </form>
            </>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerify2FA}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Xác thực 2 bước</h2>
              <p className="text-sm text-gray-500 mb-4">Nhập mã 6 số từ ứng dụng Authenticator, hoặc mã khôi phục.</p>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={loading}
                autoFocus
                placeholder="123456"
                className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-center tracking-[0.3em] text-lg font-mono mb-4"
              />
              <button type="submit" disabled={loading} className="w-full py-3 rounded-lg bg-primary text-white font-bold disabled:opacity-60">
                {loading ? 'Đang xác thực...' : 'Xác nhận'}
              </button>
              <button
                type="button"
                onClick={() => { setStep('credentials'); setCode(''); setError(null); }}
                className="w-full mt-2 py-2 text-sm text-gray-500 hover:text-gray-700"
              >
                Quay lại
              </button>
            </form>
          )}

          {step === 'setup' && setupData && !recoveryCodes && (
            <form onSubmit={handleEnableFromSetup}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Thiết lập 2FA (bắt buộc)</h2>
              <p className="text-sm text-gray-500 mb-3">
                Quản trị viên yêu cầu bật xác thực 2 bước. Quét QR hoặc nhập bí mật thủ công vào Google Authenticator.
              </p>
              <QRCodeBox uri={setupData.otpauth_uri} />
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 mb-4">
                <div className="text-xs text-gray-500 mb-1">Bí mật (nhập thủ công nếu cần):</div>
                <code className="text-xs break-all font-mono text-gray-800">{setupData.secret}</code>
              </div>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={loading}
                autoFocus
                placeholder="Mã 6 số"
                className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-center tracking-[0.3em] text-lg font-mono mb-4"
              />
              <button type="submit" disabled={loading} className="w-full py-3 rounded-lg bg-primary text-white font-bold disabled:opacity-60">
                {loading ? 'Đang bật...' : 'Bật 2FA'}
              </button>
            </form>
          )}

          {step === 'setup' && recoveryCodes && (
            <div>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Mã khôi phục</h2>
              <p className="text-sm text-gray-500 mb-3">
                Lưu các mã này ở nơi an toàn. Mỗi mã chỉ dùng được 1 lần khi mất thiết bị.
              </p>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 mb-4 grid grid-cols-2 gap-2">
                {recoveryCodes.map((c) => (
                  <code key={c} className="text-xs font-mono text-gray-800">{c}</code>
                ))}
              </div>
              <button
                onClick={finishSetupContinue}
                className="w-full py-3 rounded-lg bg-primary text-white font-bold"
              >
                Tôi đã lưu — Tiếp tục
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Simple QR renderer using api.qrserver.com (no extra npm dep). */
function QRCodeBox({ uri }: { uri: string }) {
  const src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(uri)}`;
  return (
    <div className="flex justify-center mb-3">
      <img src={src} alt="2FA QR" width={200} height={200} className="border border-gray-200 rounded" />
    </div>
  );
}
