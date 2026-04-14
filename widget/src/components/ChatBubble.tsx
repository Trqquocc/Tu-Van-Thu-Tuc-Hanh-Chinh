import type { WidgetConfig } from '../types';

interface ChatBubbleProps {
  config: WidgetConfig | null;
  onClick: () => void;
  unreadCount?: number;
}

// Floating action button shown when widget is closed
export function ChatBubble({ config, onClick, unreadCount = 0 }: ChatBubbleProps) {
  const themeColor = config?.theme_color ?? '#0066CC';

  return (
    <div style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 2147483647 }}>
      <button
        onClick={onClick}
        aria-label="Mở hộp thoại tư vấn"
        style={{
          width: '60px',
          height: '60px',
          borderRadius: '50%',
          backgroundColor: themeColor,
          border: 'none',
          cursor: 'pointer',
          boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'transform 0.2s ease, box-shadow 0.2s ease',
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1.08)';
          (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 6px 20px rgba(0,0,0,0.35)';
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)';
          (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 4px 16px rgba(0,0,0,0.25)';
        }}
      >
        {/* Chat bubble SVG icon */}
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M20 2H4C2.9 2 2 2.9 2 4V22L6 18H20C21.1 18 22 17.1 22 16V4C22 2.9 21.1 2 20 2Z"
            fill="white"
          />
          <circle cx="8" cy="10" r="1.2" fill={themeColor} />
          <circle cx="12" cy="10" r="1.2" fill={themeColor} />
          <circle cx="16" cy="10" r="1.2" fill={themeColor} />
        </svg>
      </button>

      {/* Unread badge — shown only when count > 0 */}
      {unreadCount > 0 && (
        <div
          aria-label={`${unreadCount} tin nhắn chưa đọc`}
          style={{
            position: 'absolute',
            top: '-4px',
            right: '-4px',
            minWidth: '20px',
            height: '20px',
            borderRadius: '10px',
            backgroundColor: '#ef4444',
            color: 'white',
            fontSize: '11px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 5px',
            boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
            pointerEvents: 'none',
          }}
        >
          {unreadCount > 99 ? '99+' : unreadCount}
        </div>
      )}
    </div>
  );
}
