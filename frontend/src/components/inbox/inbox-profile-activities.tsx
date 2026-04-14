import { Message } from '../../types';

interface Props {
  messages: Message[];
}

/**
 * Renders the last 10 messages as activity events.
 * Maps sender_type to a Vietnamese activity description.
 */
export default function InboxProfileActivities({ messages }: Props) {
  if (!messages || messages.length === 0) {
    return (
      <div className="px-4 text-xs text-gray-400 italic">Chưa có hoạt động nào</div>
    );
  }

  const recent = messages.slice(-10).reverse();

  function describeMessage(msg: Message): string {
    const preview = msg.content.length > 40
      ? msg.content.slice(0, 40) + '...'
      : msg.content;

    switch (msg.sender_type) {
      case 'visitor':
        return `Gửi tin nhắn: ${preview}`;
      case 'bot':
        return `Bot trả lời: ${preview}`;
      case 'agent':
        return `Nhân viên tiếp nhận: ${preview}`;
      default:
        return preview;
    }
  }

  function formatTime(iso: string): string {
    try {
      return new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  return (
    <div className="px-4 space-y-2">
      {recent.map((msg) => (
        <div key={msg.id} className="flex items-start gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 flex-shrink-0" />
          <div className="min-w-0">
            <div className="text-xs text-gray-700 break-words">{describeMessage(msg)}</div>
            <div className="text-[10px] text-gray-400">{formatTime(msg.created_at)}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
