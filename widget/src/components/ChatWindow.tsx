import { useState, useRef, useEffect } from 'react';
import type { ChatMessage, WidgetConfig } from '../types';
import { MessageList } from './MessageList';
import { WelcomeScreen } from './WelcomeScreen';
import { FeedbackPrompt } from './FeedbackPrompt';

interface ChatWindowProps {
  config: WidgetConfig;
  messages: ChatMessage[];
  isConnected: boolean;
  isTyping: boolean;
  streamingContent: string;
  onSend: (text: string) => void;
  onClose: () => void;
  showFeedback?: boolean;
  serverUrl?: string;
  sessionId?: string;
}

export function ChatWindow({
  config,
  messages,
  isConnected,
  isTyping,
  streamingContent,
  onSend,
  onClose,
  showFeedback = false,
  serverUrl = '',
  sessionId = '',
}: ChatWindowProps) {
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when window opens
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function handleSend() {
    const text = inputValue.trim();
    if (!text || !isConnected) return;
    setInputValue('');
    onSend(text);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const showWelcome = messages.length === 0 && !isTyping;
  const isSendDisabled = !isConnected || !inputValue.trim();

  return (
    <>
      {/* Inject global keyframe animations once */}
      <style>{`
        @keyframes tthc-slide-up {
          from { opacity: 0; transform: translateY(20px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0)  scale(1); }
        }
        @media (max-width: 480px) {
          .tthc-window {
            width: 100vw !important;
            height: 100vh !important;
            bottom: 0 !important;
            right: 0 !important;
            border-radius: 0 !important;
          }
        }
      `}</style>

      <div
        className="tthc-window"
        style={{
          position: 'fixed',
          bottom: '96px',
          right: '24px',
          width: '380px',
          height: '560px',
          borderRadius: '16px',
          backgroundColor: 'white',
          boxShadow: '0 8px 40px rgba(0,0,0,0.18)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          zIndex: 2147483646,
          fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
          animation: 'tthc-slide-up 0.25s ease-out',
        }}
      >
        {/* Header */}
        <div
          style={{
            backgroundColor: config.theme_color,
            padding: '14px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            flexShrink: 0,
          }}
        >
          {/* Avatar */}
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              backgroundColor: 'rgba(255,255,255,0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="white">
              <path d="M20 2H4C2.9 2 2 2.9 2 4V22L6 18H20C21.1 18 22 17.1 22 16V4C22 2.9 21.1 2 20 2Z" />
            </svg>
          </div>

          {/* Titles */}
          <div style={{ flexGrow: 1, minWidth: 0 }}>
            <div
              style={{
                color: 'white',
                fontWeight: 700,
                fontSize: '15px',
                lineHeight: 1.3,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {config.header_title}
            </div>
            <div
              style={{
                color: 'rgba(255,255,255,0.8)',
                fontSize: '12px',
                lineHeight: 1.3,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {config.header_subtitle}
            </div>
          </div>

          {/* Connection status dot */}
          <div
            title={isConnected ? 'Đã kết nối' : 'Đang kết nối...'}
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: isConnected ? '#4ade80' : '#facc15',
              flexShrink: 0,
              transition: 'background-color 0.3s ease',
            }}
          />

          {/* Close button */}
          <button
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '6px',
              color: 'white',
              flexShrink: 0,
              opacity: 0.85,
              transition: 'opacity 0.15s ease',
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.opacity = '1'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.opacity = '0.85'; }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
            </svg>
          </button>
        </div>

        {/* Body */}
        {showWelcome ? (
          <WelcomeScreen
            config={config}
            onSelectQuestion={(q) => {
              onSend(q);
            }}
          />
        ) : (
          <MessageList
            messages={messages}
            isTyping={isTyping}
            streamingContent={streamingContent}
            themeColor={config.theme_color}
          />
        )}

        {/* Input bar or feedback prompt */}
        {showFeedback ? (
          <FeedbackPrompt
            serverUrl={serverUrl}
            sessionId={sessionId}
            themeColor={config.theme_color}
          />
        ) : (
          <div
            style={{
              padding: '10px 12px',
              borderTop: '1px solid #eee',
              display: 'flex',
              gap: '8px',
              alignItems: 'center',
              flexShrink: 0,
              backgroundColor: 'white',
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Nhập câu hỏi của bạn..."
              disabled={!isConnected}
              style={{
                flexGrow: 1,
                padding: '10px 14px',
                borderRadius: '24px',
                border: '1.5px solid #e0e0e0',
                outline: 'none',
                fontSize: '14px',
                fontFamily: 'inherit',
                color: '#1a1a1a',
                backgroundColor: isConnected ? 'white' : '#f5f5f5',
                transition: 'border-color 0.15s ease',
              }}
              onFocus={(e) => { e.currentTarget.style.borderColor = config.theme_color; }}
              onBlur={(e) => { e.currentTarget.style.borderColor = '#e0e0e0'; }}
            />
            <button
              onClick={handleSend}
              disabled={isSendDisabled}
              aria-label="Gửi tin nhắn"
              style={{
                padding: '10px 18px',
                borderRadius: '24px',
                border: 'none',
                backgroundColor: isSendDisabled ? '#ccc' : config.theme_color,
                color: 'white',
                fontWeight: 600,
                fontSize: '14px',
                cursor: isSendDisabled ? 'not-allowed' : 'pointer',
                transition: 'background-color 0.15s ease',
                fontFamily: 'inherit',
                flexShrink: 0,
              }}
            >
              Gửi
            </button>
          </div>
        )}

        {/* Connection status bar */}
        {!isConnected && (
          <div
            style={{
              padding: '6px 12px',
              backgroundColor: '#fef3c7',
              color: '#92400e',
              fontSize: '12px',
              textAlign: 'center',
              flexShrink: 0,
            }}
          >
            Đang kết nối...
          </div>
        )}
      </div>
    </>
  );
}
