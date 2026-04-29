import { useState } from 'react';

interface FeedbackPromptProps {
  serverUrl: string;
  sessionId: string;
  themeColor: string;
}

type SubmitState = 'idle' | 'loading' | 'done' | 'duplicate';

export function FeedbackPrompt({ serverUrl, sessionId, themeColor }: FeedbackPromptProps) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [showComment, setShowComment] = useState(false);
  const [comment, setComment] = useState('');
  const [submitState, setSubmitState] = useState<SubmitState>('idle');

  async function handleSubmit() {
    if (!rating || submitState === 'loading') return;
    setSubmitState('loading');
    try {
      const res = await fetch(`${serverUrl}/api/feedback/public`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId, rating, comment }),
      });
      if (res.status === 400) {
        setSubmitState('duplicate');
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSubmitState('done');
    } catch {
      setSubmitState('idle');
    }
  }

  if (submitState === 'done') {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <div style={{ color: '#16a34a', fontWeight: 600, fontSize: '15px' }}>
          Cảm ơn bạn đã đánh giá!
        </div>
      </div>
    );
  }

  if (submitState === 'duplicate') {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <div style={{ color: '#6b7280', fontSize: '14px' }}>
          Bạn đã đánh giá phiên này rồi
        </div>
      </div>
    );
  }

  const displayRating = hovered || rating;

  return (
    <div style={{ padding: '20px', textAlign: 'center' }}>
      <div style={{ fontSize: '14px', color: '#374151', marginBottom: '12px' }}>
        Bạn đánh giá cuộc trò chuyện này thế nào?
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', marginBottom: '14px' }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <span
            key={star}
            onClick={() => setRating(star)}
            onMouseEnter={() => setHovered(star)}
            onMouseLeave={() => setHovered(0)}
            style={{
              fontSize: '28px',
              cursor: 'pointer',
              color: star <= displayRating ? '#facc15' : '#d1d5db',
              transition: 'color 0.15s ease',
              lineHeight: 1,
              userSelect: 'none',
            }}
          >
            ★
          </span>
        ))}
      </div>

      {rating > 0 && (
        <>
          <div
            onClick={() => setShowComment((v) => !v)}
            style={{
              fontSize: '13px',
              color: '#6b7280',
              cursor: 'pointer',
              marginBottom: showComment ? '8px' : '14px',
              textDecoration: 'underline',
            }}
          >
            Góp ý thêm (không bắt buộc)
          </div>

          {showComment && (
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder="Nhập góp ý của bạn..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1.5px solid #e0e0e0',
                fontSize: '13px',
                fontFamily: 'inherit',
                resize: 'vertical',
                marginBottom: '14px',
                outline: 'none',
                color: '#1a1a1a',
              }}
            />
          )}

          <button
            onClick={handleSubmit}
            disabled={submitState === 'loading'}
            style={{
              backgroundColor: themeColor,
              color: 'white',
              border: 'none',
              borderRadius: '24px',
              padding: '10px 24px',
              fontSize: '14px',
              fontWeight: 600,
              fontFamily: 'inherit',
              cursor: submitState === 'loading' ? 'not-allowed' : 'pointer',
              opacity: submitState === 'loading' ? 0.7 : 1,
              transition: 'opacity 0.15s ease',
            }}
          >
            {submitState === 'loading' ? 'Đang gửi...' : 'Gửi đánh giá'}
          </button>
        </>
      )}
    </div>
  );
}
