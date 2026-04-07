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

export default function ChannelsNotificationTab() {
  const [blinkTab, setBlinkTab] = useState(true);
  const [unreadCount, setUnreadCount] = useState('last-1');
  const [disappearMode, setDisappearMode] = useState<'user-close' | 'after-seconds'>('user-close');
  const [disappearSeconds, setDisappearSeconds] = useState('5');
  const [redDot, setRedDot] = useState(false);
  const [soundAgent, setSoundAgent] = useState(true);
  const [soundCustomer, setSoundCustomer] = useState(false);

  return (
    <div className="space-y-6">
      {/* Blink browser tab */}
      <section className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-700">Nhấp nháy tab trình duyệt</p>
          <p className="text-xs text-gray-400">Tab nhấp nháy khi có tin nhắn chưa đọc</p>
        </div>
        <ToggleSwitch checked={blinkTab} onChange={setBlinkTab} />
      </section>

      {/* Show unread messages */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-2">Hiển thị tin nhắn chưa đọc</h3>
        <select
          value={unreadCount}
          onChange={(e) => setUnreadCount(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
        >
          <option value="none">Không hiển thị</option>
          <option value="last-1">1 tin nhắn cuối</option>
          <option value="last-2">2 tin nhắn cuối</option>
          <option value="last-3">3 tin nhắn cuối</option>
        </select>
      </section>

      {/* Disappear after */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Ẩn thông báo</h3>
        <div className="space-y-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="disappear"
              checked={disappearMode === 'user-close'}
              onChange={() => setDisappearMode('user-close')}
              className="accent-blue-600"
            />
            <span className="text-sm text-gray-700">Khi người dùng đóng</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="disappear"
              checked={disappearMode === 'after-seconds'}
              onChange={() => setDisappearMode('after-seconds')}
              className="accent-blue-600"
            />
            <span className="text-sm text-gray-700">Sau</span>
            {disappearMode === 'after-seconds' && (
              <input
                type="number"
                value={disappearSeconds}
                onChange={(e) => setDisappearSeconds(e.target.value)}
                className="w-16 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                min="1"
              />
            )}
            {disappearMode === 'after-seconds' && (
              <span className="text-sm text-gray-500">giây</span>
            )}
          </label>
        </div>
      </section>

      {/* Red dot */}
      <section className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-700">Chấm đỏ thông báo</p>
          <p className="text-xs text-gray-400">Hiện chấm đỏ trên nút chat khi có tin mới</p>
        </div>
        <ToggleSwitch checked={redDot} onChange={setRedDot} />
      </section>

      {/* Sound notifications */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Âm thanh thông báo</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-700">Khi nhân viên gửi tin</p>
            <ToggleSwitch checked={soundAgent} onChange={setSoundAgent} />
          </div>
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-700">Khi khách hàng gửi tin</p>
            <ToggleSwitch checked={soundCustomer} onChange={setSoundCustomer} />
          </div>
        </div>
      </section>
    </div>
  );
}
