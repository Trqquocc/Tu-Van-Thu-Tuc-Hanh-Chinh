// Settings billing tab: Subscriptions, Add-ons, Invoices, Payment sub-tabs
import { useState } from 'react';

type BillingTab = 'subscriptions' | 'addons' | 'invoices' | 'payment';

const BILLING_TABS: { value: BillingTab; label: string }[] = [
  { value: 'subscriptions', label: 'Gói dịch vụ' },
  { value: 'addons', label: 'Tiện ích mở rộng' },
  { value: 'invoices', label: 'Hóa đơn' },
  { value: 'payment', label: 'Thanh toán' },
];

function SubscriptionsPanel() {
  return (
    <div className="space-y-4">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
        <div className="flex items-start justify-between">
          <div>
            <span className="inline-block px-2 py-0.5 bg-blue-600 text-white text-xs font-bold rounded mb-2">PRO</span>
            <h3 className="text-base font-bold text-gray-900">Gói Chuyên nghiệp</h3>
            <p className="text-sm text-gray-500 mt-1">5 nhân viên · Không giới hạn hội thoại</p>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold text-blue-700">990.000 ₫</p>
            <p className="text-xs text-gray-400">/tháng</p>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-blue-200 flex items-center justify-between">
          <p className="text-xs text-gray-500">Gia hạn: <span className="font-medium text-gray-700">01/05/2026</span></p>
          <button className="px-3 py-1.5 text-sm text-blue-600 border border-blue-300 rounded-lg hover:bg-blue-100 transition-colors">
            Nâng cấp
          </button>
        </div>
      </div>
    </div>
  );
}

function AddonsPanel() {
  return (
    <div className="space-y-3">
      {[
        { name: 'Chatbot AI', desc: 'Trả lời tự động bằng trí tuệ nhân tạo', price: '299.000 ₫/tháng', active: true },
        { name: 'Báo cáo nâng cao', desc: 'Phân tích chuyên sâu và xuất dữ liệu', price: '199.000 ₫/tháng', active: false },
        { name: 'Tích hợp CRM', desc: 'Đồng bộ dữ liệu với hệ thống CRM', price: '399.000 ₫/tháng', active: false },
      ].map((addon) => (
        <div key={addon.name} className="flex items-center justify-between p-4 bg-white rounded-xl border border-gray-100 shadow-sm">
          <div>
            <p className="text-sm font-semibold text-gray-800">{addon.name}</p>
            <p className="text-xs text-gray-400 mt-0.5">{addon.desc}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-gray-600">{addon.price}</span>
            <button className={[
              'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors',
              addon.active
                ? 'bg-gray-100 text-gray-500 hover:bg-red-50 hover:text-red-600'
                : 'bg-blue-600 text-white hover:bg-blue-700',
            ].join(' ')}>
              {addon.active ? 'Đang dùng' : 'Kích hoạt'}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function InvoicesPanel() {
  const invoices = [
    { id: 'INV-001', date: '01/03/2026', amount: '990.000 ₫', status: 'paid' },
    { id: 'INV-002', date: '01/02/2026', amount: '990.000 ₫', status: 'paid' },
    { id: 'INV-003', date: '01/01/2026', amount: '990.000 ₫', status: 'paid' },
  ];
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 text-left">
            <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Mã hóa đơn</th>
            <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Ngày</th>
            <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Số tiền</th>
            <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Trạng thái</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {invoices.map((inv) => (
            <tr key={inv.id} className="hover:bg-gray-50">
              <td className="px-5 py-3 font-medium text-blue-600">{inv.id}</td>
              <td className="px-4 py-3 text-gray-500 text-xs">{inv.date}</td>
              <td className="px-4 py-3 text-gray-800 font-medium">{inv.amount}</td>
              <td className="px-4 py-3">
                <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-medium">Đã thanh toán</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PaymentPanel() {
  return (
    <div className="max-w-md space-y-4">
      <div className="p-4 bg-white rounded-xl border border-gray-100 shadow-sm flex items-center gap-4">
        <div className="w-10 h-6 bg-blue-600 rounded flex items-center justify-center text-white text-xs font-bold">VISA</div>
        <div>
          <p className="text-sm font-medium text-gray-800">**** **** **** 4242</p>
          <p className="text-xs text-gray-400">Hết hạn 12/2028</p>
        </div>
        <span className="ml-auto text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">Mặc định</span>
      </div>
      <button className="text-sm text-blue-600 hover:text-blue-700 font-medium">+ Thêm phương thức thanh toán</button>
    </div>
  );
}

export default function SettingsBillingTab() {
  const [activeTab, setActiveTab] = useState<BillingTab>('subscriptions');

  const panels: Record<BillingTab, React.ComponentType> = {
    subscriptions: SubscriptionsPanel,
    addons: AddonsPanel,
    invoices: InvoicesPanel,
    payment: PaymentPanel,
  };
  const Panel = panels[activeTab];

  return (
    <div className="space-y-6">
      <h2 className="text-base font-bold text-gray-900">Thanh toán</h2>
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {BILLING_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={[
              'px-4 py-1.5 rounded-md text-sm font-medium transition-colors',
              activeTab === tab.value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700',
            ].join(' ')}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <Panel />
    </div>
  );
}
