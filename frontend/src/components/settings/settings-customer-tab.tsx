// Settings customer tab: customer fields, custom fields, labels
import { useState } from 'react';
import { Plus } from 'lucide-react';

function Toggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={[
        'relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200',
        enabled ? 'bg-blue-600' : 'bg-gray-200',
      ].join(' ')}
    >
      <span className={['inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform duration-200', enabled ? 'translate-x-4' : 'translate-x-0.5'].join(' ')} />
    </button>
  );
}

interface CustomerField { id: string; name: string; type: string; description: string; visible: boolean; }
interface Label { id: string; name: string; color: string; }

const DEFAULT_FIELDS: CustomerField[] = [
  { id: 'f1', name: 'Họ và tên', type: 'text', description: 'Tên đầy đủ của khách hàng', visible: true },
  { id: 'f2', name: 'Email', type: 'email', description: 'Địa chỉ email liên hệ', visible: true },
  { id: 'f3', name: 'Số điện thoại', type: 'phone', description: 'Số điện thoại di động', visible: true },
  { id: 'f4', name: 'Địa chỉ', type: 'text', description: 'Địa chỉ thường trú', visible: false },
];

const DEFAULT_LABELS: Label[] = [
  { id: 'l1', name: 'VIP', color: 'bg-yellow-100 text-yellow-700' },
  { id: 'l2', name: 'Mới', color: 'bg-green-100 text-green-700' },
  { id: 'l3', name: 'Cần hỗ trợ', color: 'bg-red-100 text-red-700' },
];

export default function SettingsCustomerTab() {
  const [fields, setFields] = useState<CustomerField[]>(DEFAULT_FIELDS);
  const [labels, setLabels] = useState<Label[]>(DEFAULT_LABELS);

  function toggleFieldVisibility(id: string) {
    setFields((prev) => prev.map((f) => f.id === id ? { ...f, visible: !f.visible } : f));
  }

  function handleCreateLabel() {
    const name = prompt('Tên nhãn:');
    if (!name?.trim()) return;
    setLabels((prev) => [...prev, { id: `l${Date.now()}`, name: name.trim(), color: 'bg-gray-100 text-gray-600' }]);
  }

  return (
    <div className="space-y-8">
      <h2 className="text-base font-bold text-gray-900">Khách hàng</h2>

      {/* Customer fields */}
      <div>
        <p className="text-xs font-semibold text-gray-600 mb-3">Trường thông tin khách hàng</p>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tên trường</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Loại</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Mô tả</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Hiển thị</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {fields.map((f) => (
                <tr key={f.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium text-gray-800">{f.name}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{f.type}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{f.description}</td>
                  <td className="px-4 py-3"><Toggle enabled={f.visible} onToggle={() => toggleFieldVisibility(f.id)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Custom fields */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-gray-600">Trường tùy chỉnh</p>
          <button className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium">
            <Plus size={12} /> Tạo trường tùy chỉnh
          </button>
        </div>
        <p className="text-xs text-gray-400">Chưa có trường tùy chỉnh nào. Tạo trường để thu thập thêm thông tin khách hàng.</p>
      </div>

      {/* Labels */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-gray-600">Nhãn khách hàng</p>
          <button onClick={handleCreateLabel} className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium">
            <Plus size={12} /> Tạo nhãn
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {labels.map((l) => (
            <span key={l.id} className={`px-3 py-1 rounded-full text-xs font-medium ${l.color}`}>{l.name}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
