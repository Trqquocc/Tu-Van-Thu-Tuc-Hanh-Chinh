import { useRef } from 'react';
import { Paperclip, Image, Smile, Bookmark, Send } from 'lucide-react';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  isNoteMode: boolean;
  onSetNoteMode: (v: boolean) => void;
  canSend: boolean;
}

export default function InboxMessageInput({
  value,
  onChange,
  onSend,
  isNoteMode,
  onSetNoteMode,
  canSend,
}: Props) {
  const inputRef = useRef<HTMLTextAreaElement>(null);

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSend();
      inputRef.current?.focus();
    }
  }

  return (
    <div
      className={[
        'flex-shrink-0 border-t border-gray-200',
        isNoteMode ? 'bg-yellow-50' : 'bg-white',
      ].join(' ')}
    >
      {/* Mode toggle toolbar */}
      <div className="flex items-center gap-1 px-3 pt-2 pb-1 border-b border-gray-100">
        <button
          onClick={() => onSetNoteMode(false)}
          className={[
            'text-xs px-2 py-1 rounded font-medium transition-colors',
            !isNoteMode ? 'bg-blue-100 text-blue-700' : 'text-gray-500 hover:text-gray-700',
          ].join(' ')}
        >
          Trả lời
        </button>
        <button
          onClick={() => onSetNoteMode(true)}
          className={[
            'text-xs px-2 py-1 rounded font-medium transition-colors',
            isNoteMode ? 'bg-yellow-200 text-yellow-800' : 'text-gray-500 hover:text-gray-700',
          ].join(' ')}
        >
          Ghi chú nội bộ
        </button>
      </div>

      {/* Textarea */}
      <div className="px-3 py-2">
        <textarea
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!canSend}
          placeholder={canSend ? 'Nhập tin nhắn...' : 'Nhận xử lý để gửi tin nhắn'}
          rows={3}
          className={[
            'w-full resize-none text-sm focus:outline-none bg-transparent text-gray-800 placeholder-gray-400',
            !canSend ? 'cursor-not-allowed opacity-60' : '',
          ].join(' ')}
        />
      </div>

      {/* Action buttons */}
      <div className="flex items-center justify-between px-3 pb-2">
        <div className="flex items-center gap-1">
          <button title="Bookmark" className="p-1.5 text-gray-400 hover:text-gray-600 rounded transition-colors">
            <Bookmark size={16} />
          </button>
          <button title="Đính kèm tệp" className="p-1.5 text-gray-400 hover:text-gray-600 rounded transition-colors">
            <Paperclip size={16} />
          </button>
          <button title="Đính kèm ảnh" className="p-1.5 text-gray-400 hover:text-gray-600 rounded transition-colors">
            <Image size={16} />
          </button>
          <button title="Emoji" className="p-1.5 text-gray-400 hover:text-gray-600 rounded transition-colors">
            <Smile size={16} />
          </button>
        </div>
        <button
          onClick={onSend}
          disabled={!canSend || !value.trim()}
          className="flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed rounded-lg px-3 py-1.5 transition-colors"
        >
          <Send size={13} />
          Gửi
        </button>
      </div>
    </div>
  );
}
