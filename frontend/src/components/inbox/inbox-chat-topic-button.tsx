import { useRef, useState } from 'react';
import { Tag } from 'lucide-react';
import apiClient from '../../api/api-client';

interface Props {
  conversationId: string;
  currentTopic: string | null;
  onTopicSaved: (topic: string | null) => void;
}

/**
 * Topic badge + inline input for setting/changing the conversation topic.
 * Submits PATCH /api/conversations/{id}/topic on Enter or blur.
 */
export default function InboxChatTopicButton({ conversationId, currentTopic, onTopicSaved }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function openInput() {
    setDraft(currentTopic ?? '');
    setError(null);
    setOpen(true);
    // focus after render
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  async function commit() {
    const topic = draft.trim() || null;
    setOpen(false);
    if (topic === currentTopic) return;
    setSaving(true);
    setError(null);
    try {
      await apiClient.patch(`/conversations/${conversationId}/topic`, { topic });
      onTopicSaved(topic);
    } catch {
      setError('Không thể lưu chủ đề');
    } finally {
      setSaving(false);
    }
  }

  if (open) {
    return (
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setOpen(false);
          }}
          placeholder="Nhập chủ đề..."
          className="text-xs border border-blue-400 rounded-lg px-2 py-1 outline-none focus:ring-1 focus:ring-blue-400 w-36"
        />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      {currentTopic && (
        <span className="text-[10px] bg-gray-100 text-gray-700 rounded-full px-1.5 py-0.5 font-medium max-w-[100px] truncate">
          {currentTopic}
        </span>
      )}
      <button
        onClick={openInput}
        disabled={saving}
        className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-blue-600 border border-gray-200 rounded-lg hover:border-blue-300 transition-colors disabled:opacity-50"
        title={currentTopic ? 'Đổi chủ đề' : 'Thêm chủ đề'}
      >
        <Tag size={14} />
      </button>
      {error && <span className="text-[10px] text-red-500">{error}</span>}
    </div>
  );
}
