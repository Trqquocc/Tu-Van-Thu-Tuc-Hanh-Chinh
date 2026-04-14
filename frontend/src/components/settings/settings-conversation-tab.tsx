// Settings conversation tab: initial message, canned responses, topics
import { useState } from 'react';
import { Plus } from 'lucide-react';

interface CannedResponse { id: string; title: string; content: string; createdBy: string; createdAt: string; }
interface Topic { id: string; name: string; description: string; createdBy: string; createdAt: string; }

const DEFAULT_CANNED: CannedResponse[] = [
  { id: 'cr1', title: 'Chào mừng', content: 'Xin chào! Tôi có thể giúp gì cho bạn về thủ tục hành chính?', createdBy: 'Nguyễn Văn An', createdAt: '01/01/2026' },
  { id: 'cr2', title: 'Tạm biệt', content: 'Cảm ơn bạn đã liên hệ. Chúc bạn một ngày tốt lành!', createdBy: 'Trần Thị Bình', createdAt: '05/01/2026' },
  { id: 'cr3', title: 'Hướng dẫn hồ sơ', content: 'Để nộp hồ sơ, bạn vui lòng mang theo CMND/CCCD bản gốc và các giấy tờ liên quan đến bộ phận một cửa.', createdBy: 'Nguyễn Văn An', createdAt: '10/01/2026' },
];

const DEFAULT_TOPICS: Topic[] = [
  { id: 't1', name: 'Đăng ký kinh doanh', description: 'Các câu hỏi về đăng ký và thay đổi đăng ký kinh doanh', createdBy: 'Nguyễn Văn An', createdAt: '01/01/2026' },
  { id: 't2', name: 'Hộ khẩu & Cư trú', description: 'Thủ tục đăng ký thường trú, tạm trú', createdBy: 'Nguyễn Văn An', createdAt: '01/01/2026' },
];

export default function SettingsConversationTab() {
  const [initialMessage, setInitialMessage] = useState('Xin chào! Bạn cần tư vấn về thủ tục hành chính gì?');
  const [canned, setCanned] = useState<CannedResponse[]>(DEFAULT_CANNED);
  const [topics, setTopics] = useState<Topic[]>(DEFAULT_TOPICS);

  function handleCreateCanned() {
    const title = prompt('Tiêu đề câu trả lời:');
    if (!title?.trim()) return;
    const content = prompt('Nội dung:') ?? '';
    const now = new Date();
    const dateStr = `${now.getDate().toString().padStart(2,'0')}/${(now.getMonth()+1).toString().padStart(2,'0')}/${now.getFullYear()}`;
    setCanned((prev) => [...prev, { id: `cr${Date.now()}`, title: title.trim(), content, createdBy: 'Bạn', createdAt: dateStr }]);
  }

  function handleCreateTopic() {
    const name = prompt('Tên chủ đề:');
    if (!name?.trim()) return;
    const now = new Date();
    const dateStr = `${now.getDate().toString().padStart(2,'0')}/${(now.getMonth()+1).toString().padStart(2,'0')}/${now.getFullYear()}`;
    setTopics((prev) => [...prev, { id: `t${Date.now()}`, name: name.trim(), description: '', createdBy: 'Bạn', createdAt: dateStr }]);
  }

  return (
    <div className="space-y-8">
      <h2 className="text-base font-bold text-gray-900">Hội thoại</h2>

      {/* Initial message */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1.5">Tin nhắn khởi đầu</label>
        <textarea
          value={initialMessage}
          onChange={(e) => setInitialMessage(e.target.value)}
          rows={3}
          className="w-full max-w-lg px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>

      {/* Canned responses */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-gray-600">Câu trả lời soạn sẵn</p>
          <button onClick={handleCreateCanned} className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium">
            <Plus size={12} /> Tạo câu trả lời
          </button>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tiêu đề</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Nội dung</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tạo bởi</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Ngày tạo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {canned.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium text-gray-800">{c.title}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs max-w-xs truncate">{c.content}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{c.createdBy}</td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{c.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Topics */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-gray-600">Chủ đề hội thoại</p>
          <button onClick={handleCreateTopic} className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium">
            <Plus size={12} /> Tạo chủ đề
          </button>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tên chủ đề</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Mô tả</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tạo bởi</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Ngày tạo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {topics.map((t) => (
                <tr key={t.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium text-gray-800">{t.name}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{t.description || '—'}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{t.createdBy}</td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{t.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
