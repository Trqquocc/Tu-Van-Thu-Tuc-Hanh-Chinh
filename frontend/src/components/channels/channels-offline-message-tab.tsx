import { useState } from 'react';

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${checked ? 'bg-blue-600' : 'bg-gray-300'}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}

export default function ChannelsOfflineMessageTab() {
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState('Hiện tại chúng tôi đang ngoài giờ làm việc. Vui lòng để lại tin nhắn và chúng tôi sẽ phản hồi sớm nhất.');
  const [fieldName, setFieldName] = useState(true);
  const [fieldEmail, setFieldEmail] = useState(true);
  const [fieldPhone, setFieldPhone] = useState(false);
  const [confirmEnabled, setConfirmEnabled] = useState(false);
  const [confirmText, setConfirmText] = useState('Cảm ơn! Chúng tôi sẽ liên hệ với bạn sớm.');

  return (
    <div className="space-y-6">
      <section className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-700">Bật tin nhắn ngoài giờ</p>
          <p className="text-xs text-gray-400">Hiển thị form khi không có nhân viên trực tuyến</p>
        </div>
        <ToggleSwitch checked={enabled} onChange={setEnabled} />
      </section>

      {enabled && (
        <>
          <section>
            <h3 className="text-sm font-semibold text-gray-700 mb-2">Nội dung thông báo</h3>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
            />
          </section>

          <section>
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Các trường thông tin</h3>
            <div className="space-y-3">
              {[
                { label: 'Họ và tên', value: fieldName, setter: setFieldName },
                { label: 'Email', value: fieldEmail, setter: setFieldEmail },
                { label: 'Số điện thoại', value: fieldPhone, setter: setFieldPhone },
              ].map(({ label, value, setter }) => (
                <div key={label} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                  <span className="text-sm text-gray-700">{label}</span>
                  <ToggleSwitch checked={value} onChange={setter} />
                </div>
              ))}
            </div>
          </section>

          <section>
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="confirm"
                checked={confirmEnabled}
                onChange={(e) => setConfirmEnabled(e.target.checked)}
                className="mt-1 accent-blue-600"
              />
              <div className="flex-1">
                <label htmlFor="confirm" className="text-sm font-medium text-gray-700 cursor-pointer">
                  Hiển thị tin nhắn xác nhận
                </label>
                {confirmEnabled && (
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    className="mt-2 w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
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
