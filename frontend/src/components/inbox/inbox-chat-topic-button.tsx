import { useRef, useState, useEffect } from 'react';
import { Tag, Plus } from 'lucide-react';
import apiClient from '../../api/api-client';

interface Props {
  conversationId: string;
  currentTopic: string | null;
  topics: string[];
  onTopicSaved: (topic: string | null) => void;
  onTopicAdded?: (topic: string) => void;
}

/**
 * Topic dropdown for setting/changing the conversation topic.
 * Shows a list of available topics from the filter sidebar + option to add new.
 */
export default function InboxChatTopicButton({ conversationId, currentTopic, topics, onTopicSaved, onTopicAdded }: Props) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [newTopic, setNewTopic] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
        setAddingNew(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  useEffect(() => {
    if (addingNew) setTimeout(() => inputRef.current?.focus(), 50);
  }, [addingNew]);

  async function selectTopic(topic: string | null) {
    if (topic === currentTopic) { setOpen(false); return; }
    setSaving(true);
    setError(null);
    try {
      await apiClient.patch(`/conversations/${conversationId}/topic`, { topic: topic ?? '' });
      onTopicSaved(topic);
      setOpen(false);
    } catch {
      setError('Không thể lưu chủ đề');
    } finally {
      setSaving(false);
    }
  }

  function handleAddNew() {
    const trimmed = newTopic.trim();
    if (!trimmed) return;
    onTopicAdded?.(trimmed);
    setNewTopic('');
    setAddingNew(false);
    selectTopic(trimmed);
  }

  return (
    <div className="relative flex items-center gap-1" ref={dropdownRef}>
      {currentTopic && (
        <span className="text-[10px] bg-gray-100 text-gray-700 rounded-full px-1.5 py-0.5 font-medium max-w-[100px] truncate">
          {currentTopic}
        </span>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={saving}
        className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-blue-600 border border-gray-200 rounded-lg hover:border-blue-300 transition-colors disabled:opacity-50"
        title={currentTopic ? 'Đổi chủ đề' : 'Thêm chủ đề'}
      >
        <Tag size={14} />
      </button>

      {open && (
        <div className="absolute right-0 top-9 z-50 bg-white border border-gray-200 rounded-lg shadow-lg w-52 py-1 max-h-64 overflow-y-auto">
          {/* Remove topic option */}
          {currentTopic && (
            <button
              onClick={() => selectTopic(null)}
              className="w-full text-left px-3 py-1.5 text-xs text-red-500 hover:bg-red-50 transition-colors"
            >
              Bỏ chủ đề
            </button>
          )}

          {/* Topic list */}
          {topics.map((t) => (
            <button
              key={t}
              onClick={() => selectTopic(t)}
              className={[
                'w-full text-left px-3 py-1.5 text-xs transition-colors',
                t === currentTopic ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700 hover:bg-gray-50',
              ].join(' ')}
            >
              {t}
            </button>
          ))}

          {/* Add new topic */}
          <div className="border-t border-gray-100 mt-1 pt-1">
            {addingNew ? (
              <div className="px-2 py-1 flex items-center gap-1">
                <input
                  ref={inputRef}
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddNew();
                    if (e.key === 'Escape') { setAddingNew(false); setNewTopic(''); }
                  }}
                  placeholder="Tên chủ đề..."
                  className="flex-1 text-xs border border-gray-300 rounded px-2 py-1 outline-none focus:ring-1 focus:ring-blue-400"
                />
              </div>
            ) : (
              <button
                onClick={() => setAddingNew(true)}
                className="w-full flex items-center gap-1 px-3 py-1.5 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-50 transition-colors"
              >
                <Plus size={11} /> Thêm chủ đề mới
              </button>
            )}
          </div>
        </div>
      )}
      {error && <span className="text-[10px] text-red-500">{error}</span>}
    </div>
  );
}
