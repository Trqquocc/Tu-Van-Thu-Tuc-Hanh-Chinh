// Invite member modal: email fields + role dropdown
import { useState } from 'react';
import { X, Plus, Send } from 'lucide-react';

interface Props {
  onClose: () => void;
}

interface InviteEntry {
  id: number;
  email: string;
  role: 'admin' | 'agent';
}

let nextId = 2;

export default function AgentsInviteModal({ onClose }: Props) {
  const [entries, setEntries] = useState<InviteEntry[]>([
    { id: 1, email: '', role: 'agent' },
  ]);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  function updateEntry(id: number, field: keyof InviteEntry, value: string) {
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, [field]: value } : e))
    );
  }

  function addEntry() {
    setEntries((prev) => [...prev, { id: nextId++, email: '', role: 'agent' }]);
  }

  function removeEntry(id: number) {
    if (entries.length === 1) return;
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  function handleSend() {
    const valid = entries.every((e) => e.email.trim().includes('@'));
    if (!valid) return;
    setSending(true);
    setTimeout(() => {
      setSending(false);
      setSent(true);
      setTimeout(onClose, 1200);
    }, 800);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-bold text-gray-900">Mời thành viên</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-3">
          {entries.map((entry) => (
            <div key={entry.id} className="flex gap-2 items-center">
              <input
                type="email"
                placeholder="Địa chỉ email"
                value={entry.email}
                onChange={(e) => updateEntry(entry.id, 'email', e.target.value)}
                className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <select
                value={entry.role}
                onChange={(e) => updateEntry(entry.id, 'role', e.target.value)}
                className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="agent">Nhân viên</option>
                <option value="admin">Quản trị viên</option>
              </select>
              {entries.length > 1 && (
                <button
                  onClick={() => removeEntry(entry.id)}
                  className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          ))}

          <button
            onClick={addEntry}
            className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            <Plus size={14} />
            Thêm email khác
          </button>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Hủy
          </button>
          <button
            onClick={handleSend}
            disabled={sending || sent}
            className="flex items-center gap-2 px-4 py-2 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            <Send size={14} />
            {sent ? 'Đã gửi!' : sending ? 'Đang gửi...' : 'Gửi lời mời'}
          </button>
        </div>
      </div>
    </div>
  );
}
