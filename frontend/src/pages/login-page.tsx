import React, { useState } from 'react';
import { useAuth } from '../contexts/auth-context';
import apiClient from '../api/api-client';
import { DEFAULT_APP_NAME } from '../lib/branding';

type LoginTab = 'email' | 'phone';
type Step = 'credentials' | 'otp' | 'setup';

interface SetupData {
  secret: string;
  otpauth_uri: string;
}

/** Inline SVG spinner for loading state */
function Spinner() {
  return (
    <svg
      className="animate-spin h-4 w-4 text-white inline-block mr-2"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

/** Slide-in animated error banner */
function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2.5"
      style={{ animation: 'slideInDown 0.2s ease-out' }}
    >
      {/* Warning icon */}
      <svg
        className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
        />
      </svg>
      <span>{message}</span>
    </div>
  );
}

/** Styled text/email/tel/password input with focus ring */
function FormInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={[
        'w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-gray-900 text-sm bg-gray-50',
        'transition-all duration-200',
        'focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 focus:bg-white',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        'placeholder:text-gray-400',
        props.className ?? '',
      ].join(' ')}
    />
  );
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
    <>
      {/* Keyframe for slide-in error animation */}
      <style>{`
        @keyframes slideInDown {
          from { opacity: 0; transform: translateY(-8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeScaleIn {
          from { opacity: 0; transform: scale(0.97) translateY(8px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>

      <div
        className="min-h-screen flex items-center justify-center p-4"
        style={{
          background:
            'linear-gradient(135deg, #1e3a8a 0%, #2563eb 35%, #3b82f6 60%, #1e293b 100%)',
        }}
      >
        {/* Decorative blurred blobs */}
        <div
          className="absolute top-0 left-0 w-96 h-96 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(99,102,241,0.25) 0%, transparent 70%)',
            transform: 'translate(-30%, -30%)',
          }}
        />
        <div
          className="absolute bottom-0 right-0 w-96 h-96 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(56,189,248,0.18) 0%, transparent 70%)',
            transform: 'translate(30%, 30%)',
          }}
        />

        <div className="relative w-full max-w-md" style={{ animation: 'fadeScaleIn 0.35s ease-out' }}>
          {/* Header above card */}
          <div className="text-center mb-7">
            {/* Brand icon */}
            <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-black/20">
              <span className="text-white text-2xl font-extrabold">T</span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">{DEFAULT_APP_NAME}</h1>
            <p className="text-blue-200/80 text-sm mt-1.5">
              Nền tảng hỗ trợ đa kênh
            </p>
          </div>

          {/* Card */}
          <div className="bg-white rounded-2xl shadow-2xl shadow-black/30 p-8">
            {/* Error banner with slide-in animation */}
            {error && <ErrorBanner message={error} />}

            {/* ── Step: credentials ── */}
            {step === 'credentials' && (
              <>
                {/* Email / Phone tab switcher */}
                <div className="flex rounded-xl bg-gray-100 p-1 mb-6 gap-1">
                  <button
                    type="button"
                    onClick={() => { setTab('email'); setIdentifier(''); setError(null); }}
                    className={[
                      'flex-1 py-2 text-sm font-semibold rounded-lg transition-all duration-200',
                      tab === 'email'
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700',
                    ].join(' ')}
                  >
                    Email
                  </button>
                  <button
                    type="button"
                    onClick={() => { setTab('phone'); setIdentifier(''); setError(null); }}
                    className={[
                      'flex-1 py-2 text-sm font-semibold rounded-lg transition-all duration-200',
                      tab === 'phone'
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700',
                    ].join(' ')}
                  >
                    Số điện thoại
                  </button>
                </div>

                <form onSubmit={handleCredentialsSubmit} noValidate>
                  <div className="mb-4">
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                      {tab === 'email' ? 'Email' : 'Số điện thoại'}
                    </label>
                    <FormInput
                      type={tab === 'email' ? 'email' : 'tel'}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      disabled={loading}
                      autoFocus
                      placeholder={tab === 'email' ? 'agent@danang.gov.vn' : '0901 234 567'}
                    />
                  </div>

                  <div className="mb-6">
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                      Mật khẩu
                    </label>
                    <FormInput
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={loading}
                      placeholder="••••••••"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-bold transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed shadow-md shadow-blue-600/30 hover:shadow-lg hover:shadow-blue-600/40 flex items-center justify-center"
                  >
                    {loading && <Spinner />}
                    {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
                  </button>
                </form>
              </>
            )}

            {/* ── Step: OTP verification ── */}
            {step === 'otp' && (
              <form onSubmit={handleVerify2FA}>
                {/* 2FA icon header */}
                <div className="flex flex-col items-center mb-5">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center mb-3">
                    <svg className="w-6 h-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <h2 className="text-lg font-bold text-gray-900">Xác thực 2 bước</h2>
                  <p className="text-sm text-gray-500 text-center mt-1">
                    Nhập mã 6 số từ ứng dụng Authenticator, hoặc mã khôi phục.
                  </p>
                </div>

                <FormInput
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  disabled={loading}
                  autoFocus
                  placeholder="123456"
                  className="text-center tracking-[0.4em] text-xl font-mono mb-5"
                />

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-all duration-200 disabled:opacity-60 shadow-md shadow-blue-600/30 flex items-center justify-center"
                >
                  {loading && <Spinner />}
                  {loading ? 'Đang xác thực...' : 'Xác nhận'}
                </button>

                <button
                  type="button"
                  onClick={() => { setStep('credentials'); setCode(''); setError(null); }}
                  className="w-full mt-3 py-2 text-sm text-gray-400 hover:text-gray-600 transition-colors duration-150"
                >
                  ← Quay lại
                </button>
              </form>
            )}

            {/* ── Step: 2FA setup (QR + enable) ── */}
            {step === 'setup' && setupData && !recoveryCodes && (
              <form onSubmit={handleEnableFromSetup}>
                <div className="flex flex-col items-center mb-4">
                  <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center mb-3">
                    <svg className="w-6 h-6 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  </div>
                  <h2 className="text-lg font-bold text-gray-900">Thiết lập 2FA (bắt buộc)</h2>
                  <p className="text-sm text-gray-500 text-center mt-1">
                    Quản trị viên yêu cầu bật xác thực 2 bước. Quét QR hoặc nhập bí mật thủ công vào Google Authenticator.
                  </p>
                </div>

                <QRCodeBox uri={setupData.otpauth_uri} />

                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 mb-5">
                  <div className="text-xs font-medium text-gray-400 mb-1">Bí mật (nhập thủ công nếu cần):</div>
                  <code className="text-xs break-all font-mono text-gray-700 leading-relaxed">
                    {setupData.secret}
                  </code>
                </div>

                <div className="mb-5">
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                    Mã xác thực
                  </label>
                  <FormInput
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    disabled={loading}
                    autoFocus
                    placeholder="Mã 6 số"
                    className="text-center tracking-[0.4em] text-xl font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-all duration-200 disabled:opacity-60 shadow-md shadow-blue-600/30 flex items-center justify-center"
                >
                  {loading && <Spinner />}
                  {loading ? 'Đang bật...' : 'Bật 2FA'}
                </button>
              </form>
            )}

            {/* ── Step: recovery codes ── */}
            {step === 'setup' && recoveryCodes && (
              <div>
                <div className="flex flex-col items-center mb-5">
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center mb-3">
                    <svg className="w-6 h-6 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h2 className="text-lg font-bold text-gray-900">Mã khôi phục</h2>
                  <p className="text-sm text-gray-500 text-center mt-1">
                    Lưu các mã này ở nơi an toàn. Mỗi mã chỉ dùng được 1 lần khi mất thiết bị.
                  </p>
                </div>

                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-5 grid grid-cols-2 gap-2">
                  {recoveryCodes.map((c) => (
                    <code key={c} className="text-xs font-mono text-gray-700 bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-center">
                      {c}
                    </code>
                  ))}
                </div>

                <button
                  onClick={finishSetupContinue}
                  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-all duration-200 shadow-md shadow-blue-600/30"
                >
                  Tôi đã lưu — Tiếp tục
                </button>
              </div>
            )}
          </div>

          {/* Footer note */}
          <p className="text-center text-blue-200/50 text-xs mt-5">
            Hệ thống nội bộ — Chỉ dành cho nhân viên được cấp phép
          </p>
        </div>
      </div>
    </>
  );
}

/** Simple QR renderer using api.qrserver.com (no extra npm dep). */
function QRCodeBox({ uri }: { uri: string }) {
  const src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(uri)}`;
  return (
    <div className="flex justify-center mb-4">
      <div className="p-2 bg-white border border-gray-200 rounded-xl shadow-sm">
        <img src={src} alt="2FA QR" width={180} height={180} className="rounded-lg" />
      </div>
    </div>
  );
}
