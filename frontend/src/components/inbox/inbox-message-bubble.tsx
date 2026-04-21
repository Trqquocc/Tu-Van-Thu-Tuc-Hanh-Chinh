import { Bot } from 'lucide-react';
import { Message } from '../../types';
import InboxMessageMarkdown from './inbox-message-markdown';

function formatTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const time = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  if (isToday) return `${time} · Hôm nay`;
  if (isYesterday) return `${time} · Hôm qua`;
  return `${time} · ${date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}`;
}

export default function InboxMessageBubble({ message }: { message: Message }) {
  const isAgent = message.sender_type === 'agent';
  const isBot = message.sender_type === 'bot';
  const isVisitor = message.sender_type === 'visitor';

  return (
    <div
      className={[
        'flex mb-2 px-3',
        isAgent ? 'flex-row-reverse' : 'flex-row',
      ].join(' ')}
    >
      {/* Bot icon for bot messages */}
      {isBot && (
        <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mr-2 mt-1">
          <Bot size={14} className="text-blue-600" />
        </div>
      )}

      <div className={['flex flex-col max-w-[68%]', isAgent ? 'items-end' : 'items-start'].join(' ')}>
        <span className="text-[10px] text-gray-400 mb-1 px-1">
          {isAgent ? (message.sender_name || 'Nhân viên') : isBot ? 'Bot' : 'Khách'} · {formatTime(message.created_at)}
        </span>
        <div
          className={[
            'px-2.5 py-1.5 text-[13px] leading-relaxed break-words rounded-2xl',
            isAgent
              ? 'bg-purple-600 text-white rounded-tr-sm'
              : isVisitor
              ? 'bg-white text-gray-900 border border-gray-200 rounded-tl-sm'
              : 'bg-blue-50 text-gray-800 border border-blue-100 rounded-tl-sm',
          ].join(' ')}
        >
          <InboxMessageMarkdown
            content={message.content}
            variant={isAgent ? 'agent' : isBot ? 'bot' : 'visitor'}
          />
        </div>
      </div>
    </div>
  );
}
