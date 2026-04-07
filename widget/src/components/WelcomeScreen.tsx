import type { WidgetConfig } from '../types';

interface WelcomeScreenProps {
  config: WidgetConfig;
  onSelectQuestion: (text: string) => void;
}

// Shown when the chat panel has no messages yet
export function WelcomeScreen({ config, onSelectQuestion }: WelcomeScreenProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '24px 20px',
        flexGrow: 1,
        overflowY: 'auto',
      }}
    >
      {/* Bot avatar */}
      <div
        style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          backgroundColor: config.theme_color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '16px',
          flexShrink: 0,
        }}
      >
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15v-4H7l5-8v4h4l-5 8z"
            fill="white"
          />
        </svg>
      </div>

      {/* Titles */}
      <h2
        style={{
          margin: '0 0 4px',
          fontSize: '18px',
          fontWeight: 700,
          color: '#1a1a1a',
          textAlign: 'center',
        }}
      >
        {config.header_title}
      </h2>
      <p
        style={{
          margin: '0 0 16px',
          fontSize: '13px',
          color: '#666',
          textAlign: 'center',
        }}
      >
        {config.header_subtitle}
      </p>

      {/* Welcome message */}
      <div
        style={{
          backgroundColor: '#f5f7fa',
          borderRadius: '12px',
          padding: '14px 16px',
          marginBottom: '20px',
          fontSize: '14px',
          lineHeight: '1.6',
          color: '#333',
          whiteSpace: 'pre-line',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        {config.welcome_message}
      </div>

      {/* Suggested questions */}
      {config.suggested_questions.length > 0 && (
        <div style={{ width: '100%' }}>
          <p
            style={{
              margin: '0 0 10px',
              fontSize: '12px',
              fontWeight: 600,
              color: '#888',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}
          >
            Câu hỏi thường gặp
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {config.suggested_questions.map((question, idx) => (
              <button
                key={idx}
                onClick={() => onSelectQuestion(question)}
                style={{
                  textAlign: 'left',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: `1.5px solid ${config.theme_color}`,
                  backgroundColor: 'white',
                  color: config.theme_color,
                  fontSize: '13px',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s ease, color 0.15s ease',
                  fontFamily: 'inherit',
                  lineHeight: '1.4',
                }}
                onMouseEnter={(e) => {
                  const btn = e.currentTarget as HTMLButtonElement;
                  btn.style.backgroundColor = config.theme_color;
                  btn.style.color = 'white';
                }}
                onMouseLeave={(e) => {
                  const btn = e.currentTarget as HTMLButtonElement;
                  btn.style.backgroundColor = 'white';
                  btn.style.color = config.theme_color;
                }}
              >
                {question}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
