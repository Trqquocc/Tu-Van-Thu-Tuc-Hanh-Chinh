import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, Trash2, Bot, User, Wifi, WifiOff } from 'lucide-react';
import { TOKEN_KEY } from '../api/api-client';

interface ChatMessage {
  id: string;
  role: 'user' | 'bot';
  content: string;
  /** Streaming content accumulates here before finalization */
  streaming?: boolean;
}

interface WsIncoming {
  type: 'message' | 'stream' | 'typing';
  sender_type?: string;
  content?: string;
  id?: string;
}

function buildWsUrl(sessionId: string): string {
  const token = localStorage.getItem(TOKEN_KEY) ?? '';
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  const host = window.location.host;
  return `${proto}://${host}/ws/chat/${sessionId}${token ? `?token=${token}` : ''}`;
}

function randomSessionId(): string {
  return `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function TestSessionPage() {
  const navigate = useNavigate();

  // Config bar state
  const [botId, setBotId] = useState('');
  const [pat, setPat] = useState('');
  const [visitorName, setVisitorName] = useState('Tester');
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const sessionIdRef = useRef<string>(randomSessionId());
  const streamingIdRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const disconnect = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
    setConnected(false);
    setConnecting(false);
    setIsTyping(false);
    streamingIdRef.current = null;
  }, []);

  const handleConnect = useCallback(() => {
    if (connected) {
      disconnect();
      return;
    }

    // Regenerate session so each connect starts fresh
    sessionIdRef.current = randomSessionId();
    setConnecting(true);
    setMessages([]);

    const ws = new WebSocket(buildWsUrl(sessionIdRef.current));
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setConnecting(false);

      // Send custom bot credentials if provided so the backend uses them for this session
      if (botId.trim() || pat.trim()) {
        ws.send(JSON.stringify({
          type: 'init',
          bot_id: botId.trim(),
          pat: pat.trim(),
        }));
      }

      setMessages([
        {
          id: 'welcome',
          role: 'bot',
          content: `Xin chào${visitorName ? ` ${visitorName}` : ''}! Tôi là trợ lý tư vấn thủ tục hành chính. Bạn cần hỗ trợ gì?`,
        },
      ]);
    };

    ws.onmessage = (event: MessageEvent) => {
      try {
        const data: WsIncoming = JSON.parse(event.data as string);

        if (data.type === 'typing') {
          setIsTyping(true);
          return;
        }

        if (data.type === 'stream' && data.sender_type === 'bot') {
          setIsTyping(false);
          const chunk = data.content ?? '';
          setMessages((prev) => {
            // If currently streaming, append to last bot streaming message
            const last = prev[prev.length - 1];
            if (last?.streaming && last.role === 'bot') {
              return [
                ...prev.slice(0, -1),
                { ...last, content: last.content + chunk },
              ];
            }
            // Start new streaming bubble
            const newId = `stream-${Date.now()}`;
            streamingIdRef.current = newId;
            return [...prev, { id: newId, role: 'bot', content: chunk, streaming: true }];
          });
          return;
        }

        if (data.type === 'message' && data.sender_type === 'bot') {
          setIsTyping(false);
          const content = data.content ?? '';
          setMessages((prev) => {
            // Finalize streaming bubble if present
            const last = prev[prev.length - 1];
            if (last?.streaming && last.role === 'bot') {
              return [...prev.slice(0, -1), { ...last, content, streaming: false, id: data.id ?? last.id }];
            }
            return [...prev, { id: data.id ?? `bot-${Date.now()}`, role: 'bot', content }];
          });
          streamingIdRef.current = null;
        }
      } catch {
        // malformed message — ignore
      }
    };

    ws.onerror = () => {
      setConnected(false);
      setConnecting(false);
    };

    ws.onclose = () => {
      setConnected(false);
      setConnecting(false);
    };
  }, [connected, disconnect, visitorName]);

  // Cleanup on unmount
  useEffect(() => () => { wsRef.current?.close(); }, []);

  function handleSend() {
    const text = inputValue.trim();
    if (!text || !connected || !wsRef.current) return;

    setInputValue('');
    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: 'user', content: text },
    ]);

    wsRef.current.send(JSON.stringify({ type: 'message', content: text }));
  }

  function handleClear() {
    setMessages([]);
    streamingIdRef.current = null;
  }

  const canSend = connected && inputValue.trim().length > 0;

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-200">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
        >
          <ArrowLeft size={16} />
          Quay lại
        </button>
        <span className="text-gray-300">|</span>
        <h1 className="text-sm font-semibold text-gray-800">Test Bot Session</h1>
        <div className="ml-auto flex items-center gap-2">
          {connected ? (
            <span className="flex items-center gap-1.5 text-xs font-medium text-green-600">
              <Wifi size={13} /> Đã kết nối
            </span>
          ) : connecting ? (
            <span className="flex items-center gap-1.5 text-xs font-medium text-yellow-600">
              <Wifi size={13} /> Đang kết nối...
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs font-medium text-gray-400">
              <WifiOff size={13} /> Chưa kết nối
            </span>
          )}
        </div>
      </div>

      {/* Config bar */}
      <div className="px-4 py-3 bg-white border-b border-gray-200">
        <div className="flex flex-wrap gap-2 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-medium text-gray-500 uppercase tracking-wide">Bot ID</label>
            <input
              type="text"
              value={botId}
              onChange={(e) => setBotId(e.target.value)}
              placeholder="Coze Bot ID (tùy chọn)"
              disabled={connected}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 font-mono w-52 disabled:bg-gray-50 disabled:text-gray-400"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-medium text-gray-500 uppercase tracking-wide">Personal Token</label>
            <input
              type="password"
              value={pat}
              onChange={(e) => setPat(e.target.value)}
              placeholder="PAT (tùy chọn)"
              disabled={connected}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 font-mono w-52 disabled:bg-gray-50 disabled:text-gray-400"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-medium text-gray-500 uppercase tracking-wide">Tên</label>
            <input
              type="text"
              value={visitorName}
              onChange={(e) => setVisitorName(e.target.value)}
              placeholder="Tên người dùng"
              disabled={connected}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 w-36 disabled:bg-gray-50 disabled:text-gray-400"
            />
          </div>
          <button
            onClick={handleConnect}
            disabled={connecting}
            className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              connected
                ? 'bg-red-50 text-red-600 border border-red-200 hover:bg-red-100'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {connecting ? 'Đang kết nối...' : connected ? 'Ngắt kết nối' : 'Kết nối'}
          </button>
          {messages.length > 0 && (
            <button
              onClick={handleClear}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Trash2 size={13} />
              Xóa hội thoại
            </button>
          )}
        </div>
        {(botId || pat) && !connected && (
          <p className="mt-1.5 text-xs text-gray-400">
            Sử dụng Bot ID / PAT tùy chỉnh. Để trống để dùng cấu hình mặc định từ server.
          </p>
        )}
      </div>

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.length === 0 && !connected && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-gray-400">
            <Bot size={40} className="opacity-30" />
            <p className="text-sm">Nhấn <strong>Kết nối</strong> để bắt đầu phiên test</p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-end gap-2 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
          >
            {/* Avatar */}
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                msg.role === 'bot' ? 'bg-blue-100' : 'bg-blue-100'
              }`}
            >
              {msg.role === 'bot' ? (
                <Bot size={14} className="text-blue-600" />
              ) : (
                <User size={14} className="text-blue-600" />
              )}
            </div>

            {/* Bubble */}
            <div
              className={`max-w-[70%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white rounded-br-sm'
                  : 'bg-white border border-gray-200 text-gray-800 rounded-bl-sm shadow-sm'
              } ${msg.streaming ? 'opacity-90' : ''}`}
            >
              {msg.content}
              {msg.streaming && (
                <span className="inline-block w-1 h-3.5 ml-0.5 bg-current opacity-70 animate-pulse rounded-sm" />
              )}
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {isTyping && (
          <div className="flex items-end gap-2">
            <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
              <Bot size={14} className="text-blue-600" />
            </div>
            <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input bar */}
      <div className="px-4 py-3 bg-white border-t border-gray-200 flex gap-2 items-center">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
          placeholder={connected ? 'Nhập tin nhắn...' : 'Kết nối trước để chat...'}
          disabled={!connected}
          className="flex-1 px-4 py-2.5 text-sm border border-gray-300 rounded-full focus:outline-none focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-400 transition-colors"
        />
        <button
          onClick={handleSend}
          disabled={!canSend}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-full hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Send size={14} />
          Gửi
        </button>
      </div>
    </div>
  );
}
