import { useState } from 'react';
import type { WidgetConfig, LeadFormFields } from '../types';

interface LeadFormProps {
  config: WidgetConfig;
  sessionId: string;
  serverUrl: string;
  onComplete: (newSessionId?: string) => void;
  onSkip?: () => void;
}

interface FormState {
  name: string;
  phone: string;
  email: string;
  gdprChecked: boolean;
}

const DEFAULT_FIELDS: LeadFormFields = { name: true, phone: true, email: false };

/** Lead form shown before chat when lead_form_mode is non-skippable or skippable */
export function LeadForm({ config, sessionId, serverUrl, onComplete, onSkip }: LeadFormProps) {
  const fields: LeadFormFields = config.lead_form_fields ?? DEFAULT_FIELDS;
  const introText =
    config.lead_form_intro ?? 'Vui lòng để lại thông tin để chúng tôi hỗ trợ bạn tốt hơn.';
  const gdprEnabled = config.gdpr_enabled ?? false;
  const gdprText =
    config.gdpr_text ?? 'Tôi đồng ý với chính sách bảo mật và điều khoản sử dụng.';
  const isSkippable = config.lead_form_mode === 'skippable';

  const [form, setForm] = useState<FormState>({
    name: '',
    phone: '',
    email: '',
    gdprChecked: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function isValid(): boolean {
    if (fields.name && !form.name.trim()) return false;
    if (fields.phone && !form.phone.trim()) return false;
    if (fields.email && !form.email.trim()) return false;
    if (gdprEnabled && !form.gdprChecked) return false;
    return true;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid()) return;
    setSubmitting(true);
    setError(null);
    try {
      const body: Record<string, string> = { session_id: sessionId };
      if (fields.name && form.name.trim()) body.name = form.name.trim();
      if (fields.phone && form.phone.trim()) body.phone = form.phone.trim();
      if (fields.email && form.email.trim()) body.email = form.email.trim();
      if (config.id) body.channel_id = config.id;

      const res = await fetch(`${serverUrl}/api/visitors/public`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json().catch(() => null)) as { session_id?: string } | null;
      const returnedSid = data?.session_id;
      // Backend may rotate session_id when promoting to a NEW lead — propagate it
      onComplete(returnedSid && returnedSid !== sessionId ? returnedSid : undefined);
    } catch {
      setError('Không thể lưu thông tin. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '9px 12px',
    borderRadius: '8px',
    border: '1.5px solid #e0e0e0',
    outline: 'none',
    fontSize: '14px',
    fontFamily: 'inherit',
    color: '#1a1a1a',
    boxSizing: 'border-box',
  };

  return (
    <div
      style={{
        flex: 1,
        overflowY: 'auto',
        padding: '20px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }}
    >
      {/* Intro text */}
      <p style={{ fontSize: '14px', color: '#444', lineHeight: 1.5, margin: 0 }}>
        {introText}
      </p>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {fields.name && (
          <div>
            <label
              style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#333', marginBottom: '4px' }}
            >
              Họ và tên <span style={{ color: '#e53e3e' }}>*</span>
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Nguyễn Văn A"
              required
              style={inputStyle}
            />
          </div>
        )}

        {fields.phone && (
          <div>
            <label
              style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#333', marginBottom: '4px' }}
            >
              Số điện thoại <span style={{ color: '#e53e3e' }}>*</span>
            </label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="0901 234 567"
              required
              style={inputStyle}
            />
          </div>
        )}

        {fields.email && (
          <div>
            <label
              style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#333', marginBottom: '4px' }}
            >
              Email <span style={{ color: '#e53e3e' }}>*</span>
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="example@email.com"
              required
              style={inputStyle}
            />
          </div>
        )}

        {gdprEnabled && (
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.gdprChecked}
              onChange={(e) => setForm((f) => ({ ...f, gdprChecked: e.target.checked }))}
              style={{ marginTop: '3px', accentColor: config.theme_color, flexShrink: 0 }}
            />
            <span style={{ fontSize: '12px', color: '#555', lineHeight: 1.5 }}>{gdprText}</span>
          </label>
        )}

        {error && (
          <p style={{ fontSize: '12px', color: '#e53e3e', margin: 0 }}>{error}</p>
        )}

        <div style={{ display: 'flex', gap: '8px', paddingTop: '4px' }}>
          <button
            type="submit"
            disabled={submitting || !isValid()}
            style={{
              flex: 1,
              padding: '10px',
              borderRadius: '24px',
              border: 'none',
              backgroundColor: submitting || !isValid() ? '#ccc' : config.theme_color,
              color: 'white',
              fontWeight: 600,
              fontSize: '14px',
              cursor: submitting || !isValid() ? 'not-allowed' : 'pointer',
              fontFamily: 'inherit',
              transition: 'background-color 0.15s ease',
            }}
          >
            {submitting ? 'Đang gửi...' : 'Bắt đầu chat'}
          </button>

          {isSkippable && onSkip && (
            <button
              type="button"
              onClick={onSkip}
              style={{
                padding: '10px 16px',
                borderRadius: '24px',
                border: '1.5px solid #e0e0e0',
                backgroundColor: 'white',
                color: '#666',
                fontWeight: 500,
                fontSize: '14px',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              Bỏ qua
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
