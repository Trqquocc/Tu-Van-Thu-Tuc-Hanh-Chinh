// Settings channels tab: channel table + create button
import { useState } from 'react';
import { Plus } from 'lucide-react';

interface Channel {
  id: string;
  name: string;
  platform: string;
  createdBy: string;
  createdAt: string;
}

const MOCK_CHANNELS: Channel[] = [
  { id: 'ch1', name: 'Website chính thức', platform: 'Website', createdBy: 'Nguyễn Văn An', createdAt: '01/01/2026' },
  { id: 'ch2', name: 'Fanpage TTHC Đà Nẵng', platform: 'Facebook', createdBy: 'Nguyễn Văn An', createdAt: '05/01/2026' },
  { id: 'ch3', name: 'Zalo OA TTHC', platform: 'Zalo', createdBy: 'Trần Thị Bình', createdAt: '10/01/2026' },
];

const PLATFORM_COLORS: Record<string, string> = {
  Website: 'bg-blue-100 text-blue-700',
  Facebook: 'bg-indigo-100 text-indigo-700',
  Zalo: 'bg-cyan-100 text-cyan-700',
};

export default function SettingsChannelsTab() {
  const [channels, setChannels] = useState<Channel[]>(MOCK_CHANNELS);

  function handleCreate() {
    const name = prompt('Tên kênh mới:');
    if (!name?.trim()) return;
    const now = new Date();
    const dateStr = `${now.getDate().toString().padStart(2,'0')}/${(now.getMonth()+1).toString().padStart(2,'0')}/${now.getFullYear()}`;
    setChannels((prev) => [...prev, {
      id: `ch${Date.now()}`,
      name: name.trim(),
      platform: 'Website',
      createdBy: 'Bạn',
      createdAt: dateStr,
    }]);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-gray-900">Kênh kết nối</h2>
        <button
          onClick={handleCreate}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus size={14} />
          Tạo kênh mới
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left">
              <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tên kênh</th>
              <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Nền tảng</th>
              <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tạo bởi</th>
              <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Ngày tạo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {channels.map((ch) => (
              <tr key={ch.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-5 py-3 font-medium text-gray-800">{ch.name}</td>
                <td className="px-4 py-3">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${PLATFORM_COLORS[ch.platform] ?? 'bg-gray-100 text-gray-600'}`}>
                    {ch.platform}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-500 text-xs">{ch.createdBy}</td>
                <td className="px-4 py-3 text-gray-400 text-xs">{ch.createdAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
