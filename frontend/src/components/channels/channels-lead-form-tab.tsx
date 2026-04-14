import type { WidgetConfig, LeadFormFields } from '../../types';

const DEFAULT_INTRO = 'Vui lòng để lại thông tin để chúng tôi hỗ trợ bạn tốt hơn.';
const DEFAULT_GDPR_TEXT = 'Tôi đồng ý với chính sách bảo mật và điều khoản sử dụng.';
const DEFAULT_FIELDS: LeadFormFields = { name: true, phone: true, email: false };

interface Props {
  config: WidgetConfig;
  onChange: (partial: Partial<WidgetConfig>) => void;
}

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${checked ? 'bg-blue-600' : 'bg-gray-300'}`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`}
      />
    </button>
  );
}

export default function ChannelsLeadFormTab({ config, onChange }: Props) {
  const mode = config.lead_form_mode ?? 'disabled';
  const introText = config.lead_form_intro ?? DEFAULT_INTRO;
  const fields: LeadFormFields = config.lead_form_fields
    ? (config.lead_form_fields as LeadFormFields)
    : DEFAULT_FIELDS;
  const gdprEnabled = config.gdpr_enabled ?? false;
  const gdprText = config.gdpr_text ?? DEFAULT_GDPR_TEXT;

  function handleFieldToggle(field: keyof LeadFormFields, value: boolean) {
    onChange({ lead_form_fields: { ...fields, [field]: value } });
  }

  return (
    <div className="space-y-6">
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Chế độ thu thập thông tin</h3>
        <select
          value={mode}
          onChange={(e) => onChange({ lead_form_mode: e.target.value as WidgetConfig['lead_form_mode'] })}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
        >
          <option value="non-skippable">Bật – Bắt buộc điền</option>
          <option value="skippable">Bật – Có thể bỏ qua</option>
          <option value="disabled">Tắt</option>
        </select>
      </section>

      {mode !== 'disabled' && (
        <>
          <section>
            <h3 className="text-sm font-semibold text-gray-700 mb-2">Văn bản giới thiệu</h3>
            <textarea
              value={introText}
              onChange={(e) => onChange({ lead_form_intro: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
            />
          </section>

          <section>
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Các trường thông tin</h3>
            <div className="space-y-3">
              {(
                [
                  { label: 'Họ và tên', field: 'name' as const },
                  { label: 'Số điện thoại', field: 'phone' as const },
                  { label: 'Email', field: 'email' as const },
                ] as { label: string; field: keyof LeadFormFields }[]
              ).map(({ label, field }) => (
                <div
                  key={field}
                  className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
                >
                  <span className="text-sm text-gray-700">{label}</span>
                  <ToggleSwitch
                    checked={fields[field]}
                    onChange={(v) => handleFieldToggle(field, v)}
                  />
                </div>
              ))}
            </div>
          </section>

          <section>
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="gdpr"
                checked={gdprEnabled}
                onChange={(e) => onChange({ gdpr_enabled: e.target.checked })}
                className="mt-1 accent-blue-600"
              />
              <div className="flex-1">
                <label htmlFor="gdpr" className="text-sm font-medium text-gray-700 cursor-pointer">
                  Tuân thủ GDPR
                </label>
                {gdprEnabled && (
                  <textarea
                    value={gdprText}
                    onChange={(e) => onChange({ gdpr_text: e.target.value })}
                    rows={3}
                    className="mt-2 w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
                  />
                )}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
