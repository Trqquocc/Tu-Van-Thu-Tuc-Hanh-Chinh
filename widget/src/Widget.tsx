import { useState, useEffect, useRef, useCallback } from 'react';
import type { ChatMessage, WidgetConfig, WsMessage } from './types';
import { ChatBubble } from './components/ChatBubble';
import { ChatWindow } from './components/ChatWindow';
import { LeadForm } from './components/LeadForm';
import { playNotificationSound } from './utils/notification-sound';
import { startTabTitleFlash, stopTabTitleFlash } from './utils/tab-title-notifier';

interface WidgetProps {
  serverUrl: string;
}

// Simple UUID v4 generator — no external dep required
function generateUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getOrCreateSessionId(): string {
  const KEY = 'tthc_session_id';
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = generateUuid();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // localStorage may be blocked (e.g. cross-origin iframe) — fall back to in-memory
    return generateUuid();
  }
}

// Normalise server URL — strip trailing slash
function normaliseServerUrl(url: string): string {
  return url.replace(/\/$/, '');
}

// Read ?channel_id from the current page URL (widget runs inside an iframe)
function getChannelIdFromUrl(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('channel_id');
  } catch {
    return null;
  }
}

export function Widget({ serverUrl }: WidgetProps) {
  const base = normaliseServerUrl(serverUrl);
  const channelId = getChannelIdFromUrl();

  const [isOpen, setIsOpen] = useState(false);
  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  // Lead form state: 'pending' = show form, 'done' = skip/submitted, only matters when mode != 'disabled'
  const [leadFormDone, setLeadFormDone] = useState(false);
  // Unread badge: count of bot/agent messages received while widget is closed
  const [unreadCount, setUnreadCount] = useState(0);
  const [showFeedback, setShowFeedback] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionId = useRef<string>(getOrCreateSessionId());
  // Track streaming message id so we can finalize it
  const streamingIdRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);
  // Ref mirror of isOpen — always current inside WS callbacks (avoids stale closure)
  const isOpenRef = useRef(false);

  // ------------------------------------------------------------------
  // Fetch widget config on mount
  // ------------------------------------------------------------------
  useEffect(() => {
    isMountedRef.current = true;

    async function loadConfig() {
      try {
        // Prefer per-channel public endpoint when channel_id is present
        const url = channelId
          ? `${base}/api/widget-config/public/${channelId}`
          : `${base}/api/widget-config`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: WidgetConfig = await res.json();
        if (isMountedRef.current) setConfig(data);
      } catch (err) {
        console.warn('[TTHC Widget] Không thể tải cấu hình widget:', err);
      }
    }

    void loadConfig();

    return () => {
      isMountedRef.current = false;
    };
  }, [base]);

  // ------------------------------------------------------------------
  // WebSocket management
  // ------------------------------------------------------------------
  const connectWs = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;

    // Convert http(s) → ws(s)
    const wsBase = base.replace(/^https/, 'wss').replace(/^http/, 'ws');
    const channelParam = config?.id ? `?channel_id=${config.id}` : '';
    const wsUrl = `${wsBase}/ws/chat/${sessionId.current}${channelParam}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      if (isMountedRef.current) setIsConnected(true);
    };

    ws.onmessage = (event: MessageEvent) => {
      if (!isMountedRef.current) return;

      let data: WsMessage;
      try {
        data = JSON.parse(event.data as string) as WsMessage;
      } catch {
        return; // ignore malformed frames
      }

      switch (data.type) {
        case 'typing':
          setIsTyping(true);
          setStreamingContent('');
          break;

        case 'stream': {
          // Accumulate streaming chunks into a transient "streaming" message
          const chunk = data.content ?? '';
          setStreamingContent((prev) => {
            const next = prev + chunk;

            // Upsert streaming bubble in messages list
            setMessages((msgs) => {
              const streamId = streamingIdRef.current ?? '__streaming__';
              streamingIdRef.current = streamId;
              const existing = msgs.find((m) => m.id === streamId);
              if (existing) {
                return msgs.map((m) =>
                  m.id === streamId ? { ...m, content: next } : m
                );
              }
              const newMsg: ChatMessage = {
                id: streamId,
                sender_type: (data.sender_type as ChatMessage['sender_type']) ?? 'bot',
                content: next,
                created_at: new Date().toISOString(),
                isStreaming: true,
              };
              return [...msgs, newMsg];
            });

            return next;
          });
          setIsTyping(false);
          break;
        }

        case 'message': {
          // Final message — replace streaming bubble (if any) or append
          const finalId = data.id ?? generateUuid();
          const finalContent = data.content ?? '';
          const senderType = (data.sender_type as ChatMessage['sender_type']) ?? 'bot';

          setMessages((msgs) => {
            const streamId = streamingIdRef.current;
            // Remove streaming placeholder and add final message
            const filtered = streamId
              ? msgs.filter((m) => m.id !== streamId)
              : msgs;
            const finalMsg: ChatMessage = {
              id: finalId,
              sender_type: senderType,
              content: finalContent,
              created_at: new Date().toISOString(),
              isStreaming: false,
            };
            return [...filtered, finalMsg];
          });

          streamingIdRef.current = null;
          setStreamingContent('');
          setIsTyping(false);

          // Notify when widget is closed and message is from bot/agent
          if (!isOpenRef.current && (senderType === 'bot' || senderType === 'agent')) {
            setUnreadCount((n) => {
              const next = n + 1;
              playNotificationSound();
              startTabTitleFlash(next);
              return next;
            });
          }
          break;
        }

        case 'status_change':
          console.info('[TTHC Widget] Trạng thái thay đổi:', data.status);
          if (data.status === 'closed') {
            setShowFeedback(true);
          }
          break;

        default:
          break;
      }
    };

    ws.onclose = () => {
      if (!isMountedRef.current) return;
      setIsConnected(false);

      // Simple reconnect after 3 s when widget is open
      if (isOpen) {
        reconnectTimerRef.current = setTimeout(() => {
          if (isMountedRef.current) connectWs();
        }, 3000);
      }
    };

    ws.onerror = () => {
      // onclose fires right after onerror — reconnect handled there
      ws.close();
    };
  }, [base, isOpen]);

  // Keep ref in sync with state
  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  // Open → connect; close → disconnect
  useEffect(() => {
    if (isOpen) {
      connectWs();
    } else {
      // Clear any pending reconnect attempt
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setIsConnected(false);
    }
  }, [isOpen, connectWs]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, []);

  // ------------------------------------------------------------------
  // Send message
  // ------------------------------------------------------------------
  function handleSend(text: string) {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

    const optimisticMsg: ChatMessage = {
      id: generateUuid(),
      sender_type: 'visitor',
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    wsRef.current.send(JSON.stringify({ type: 'message', content: text }));
  }

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------

  // Default config while loading — allows bubble to render immediately
  const effectiveConfig: WidgetConfig = config ?? {
    welcome_message: 'Xin chào! Tôi có thể giúp gì cho bạn?',
    suggested_questions: [],
    header_title: 'Tư vấn Thủ tục Hành chính',
    header_subtitle: 'Thành phố Đà Nẵng',
    theme_color: '#0066CC',
    widget_position: 'bottom-right',
  };

  const leadFormMode = effectiveConfig.lead_form_mode ?? 'disabled';
  // Show lead form when mode is non-disabled and visitor hasn't completed/skipped it yet
  const showLeadForm = isOpen && leadFormMode !== 'disabled' && !leadFormDone;

  return (
    <>
      {isOpen && showLeadForm && (
        // Render widget header + lead form (no chat input) until form is done
        <div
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
          }}
        >
          {/* Header — reuses same theme color */}
          <div
            style={{
              backgroundColor: effectiveConfig.theme_color,
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              flexShrink: 0,
            }}
          >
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
                {effectiveConfig.header_title}
              </div>
              <div
                style={{
                  color: 'rgba(255,255,255,0.8)',
                  fontSize: '12px',
                  lineHeight: 1.3,
                }}
              >
                {effectiveConfig.header_subtitle}
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              aria-label="Đóng hộp thoại"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '4px',
                color: 'white',
                opacity: 0.85,
                flexShrink: 0,
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
              </svg>
            </button>
          </div>

          {/* Lead form body */}
          <LeadForm
            config={effectiveConfig}
            sessionId={sessionId.current}
            serverUrl={base}
            onComplete={(newSid) => {
              if (newSid) {
                // Backend rotated session_id — persist & reset chat state so the
                // next WS connection binds to the new visitor/conversation.
                sessionId.current = newSid;
                try {
                  localStorage.setItem('tthc_session_id', newSid);
                } catch {
                  /* localStorage may be blocked — in-memory ref is enough */
                }
                setMessages([]);
                if (wsRef.current) {
                  wsRef.current.close();
                  wsRef.current = null;
                }
              }
              setLeadFormDone(true);
            }}
            onSkip={leadFormMode === 'skippable' ? () => setLeadFormDone(true) : undefined}
          />
        </div>
      )}

      {isOpen && !showLeadForm && (
        <ChatWindow
          config={effectiveConfig}
          messages={messages}
          isConnected={isConnected}
          isTyping={isTyping}
          streamingContent={streamingContent}
          onSend={handleSend}
          onClose={() => setIsOpen(false)}
          showFeedback={showFeedback}
          serverUrl={base}
          sessionId={sessionId.current}
        />
      )}
      <ChatBubble
        config={effectiveConfig}
        unreadCount={unreadCount}
        onClick={() => {
          setIsOpen((o) => {
            const opening = !o;
            if (opening) {
              setUnreadCount(0);
              stopTabTitleFlash();
            }
            return opening;
          });
        }}
      />
    </>
  );
}
