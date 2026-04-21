import { useEffect, useRef } from 'react';
import type { ChatMessage } from '../types';
import { MessageMarkdown } from './MessageMarkdown';

interface MessageListProps {
  messages: ChatMessage[];
  isTyping: boolean;
  streamingContent: string;
  themeColor: string;
}

// Three-dot typing indicator animation
function TypingIndicator() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        gap: '8px',
        marginBottom: '8px',
      }}
    >
      {/* Bot avatar dot */}
      <div
        style={{
          width: '28px',
          height: '28px',
          borderRadius: '50%',
          backgroundColor: '#e0e0e0',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="#888">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
        </svg>
      </div>
      <div
        style={{
          backgroundColor: '#f0f0f0',
          borderRadius: '18px 18px 18px 4px',
          padding: '12px 16px',
          display: 'flex',
          gap: '4px',
          alignItems: 'center',
        }}
      >
        <style>{`
          @keyframes tthc-bounce {
            0%, 80%, 100% { transform: translateY(0); opacity: 0.4; }
            40% { transform: translateY(-6px); opacity: 1; }
          }
        `}</style>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              backgroundColor: '#888',
              animation: `tthc-bounce 1.2s infinite ease-in-out`,
              animationDelay: `${i * 0.2}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

interface BubbleProps {
  msg: ChatMessage;
  themeColor: string;
}

function MessageBubble({ msg, themeColor }: BubbleProps) {
  const isVisitor = msg.sender_type === 'visitor';

  // Format timestamp HH:MM
  const timeLabel = (() => {
    try {
      const d = new Date(msg.created_at);
      return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  })();

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isVisitor ? 'row-reverse' : 'row',
        alignItems: 'flex-end',
        gap: '8px',
        marginBottom: '8px',
      }}
    >
      {/* Avatar (bot/agent only) */}
      {!isVisitor && (
        <div
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            backgroundColor: msg.sender_type === 'agent' ? '#10b981' : '#e0e0e0',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {msg.sender_type === 'agent' ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
              <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="#888">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
            </svg>
          )}
        </div>
      )}

      <div style={{ maxWidth: '72%', display: 'flex', flexDirection: 'column', alignItems: isVisitor ? 'flex-end' : 'flex-start' }}>
        {/* Sender label for agent */}
        {msg.sender_type === 'agent' && (
          <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 600, marginBottom: '3px' }}>
            Nhân viên hỗ trợ
          </span>
        )}

        {/* Bubble */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: isVisitor ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
            backgroundColor: isVisitor ? themeColor : '#f0f0f0',
            color: isVisitor ? 'white' : '#1a1a1a',
            fontSize: '14px',
            lineHeight: '1.55',
            wordBreak: 'break-word',
            // Visitor text should preserve its exact spacing; bot/agent
            // Markdown handles its own whitespace via rendered elements.
            whiteSpace: isVisitor ? 'pre-wrap' : 'normal',
            boxShadow: isVisitor ? 'none' : '0 1px 2px rgba(0,0,0,0.06)',
          }}
        >
          <MessageMarkdown content={msg.content} isVisitor={isVisitor} />
          {msg.isStreaming && (
            <span
              style={{
                display: 'inline-block',
                width: '2px',
                height: '14px',
                backgroundColor: '#555',
                marginLeft: '2px',
                verticalAlign: 'text-bottom',
                animation: 'tthc-blink 1s step-end infinite',
              }}
            />
          )}
        </div>

        {/* Timestamp */}
        {timeLabel && (
          <span style={{ fontSize: '11px', color: '#aaa', marginTop: '3px' }}>
            {timeLabel}
          </span>
        )}
      </div>
    </div>
  );
}

export function MessageList({ messages, isTyping, streamingContent, themeColor }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom whenever messages or streaming content changes
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, streamingContent]);

  return (
    <div
      style={{
        flexGrow: 1,
        overflowY: 'auto',
        padding: '16px 14px',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <style>{`
        @keyframes tthc-blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
      `}</style>

      {messages.map((msg) => (
        <MessageBubble key={msg.id} msg={msg} themeColor={themeColor} />
      ))}

      {/* Typing indicator */}
      {isTyping && !streamingContent && <TypingIndicator />}

      {/* Scroll anchor */}
      <div ref={bottomRef} />
    </div>
  );
}
