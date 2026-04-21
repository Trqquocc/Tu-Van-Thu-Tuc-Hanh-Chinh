import { useEffect, useRef, useState } from 'react';
import { CheckCircle, AlertOctagon, Send, X, UserPlus, RotateCcw, Trash2 } from 'lucide-react';
import { Agent, ConversationDetail, Message } from '../../types';
import apiClient from '../../api/api-client';
import { WsMessage } from '../../hooks/use-websocket';
import InboxMessageBubble from './inbox-message-bubble';
import InboxMessageInput from './inbox-message-input';
import InboxChatTopicButton from './inbox-chat-topic-button';
import InboxChatTeamButton from './inbox-chat-team-button';
import { useInboxChatActions } from './use-inbox-chat-actions';
import { TEAMS_ENABLED } from '../../config/feature-flags';

interface Props {
  conversationId: string | null;
  currentAgent: Agent | null;
  lastWsMessage: WsMessage | null;
  sendWsMessage: (msg: WsMessage) => void;
  onConversationUpdate: (conv: Partial<ConversationDetail> & { id: string }) => void;
  onNoteAdded?: () => void;
  onConversationDeleted?: (id: string) => void;
  topics?: string[];
  onTopicAdded?: (topic: string) => void;
}

export default function InboxChatArea({
  conversationId,
  currentAgent,
  lastWsMessage,
  sendWsMessage,
  onConversationUpdate,
  onNoteAdded,
  onConversationDeleted,
  topics = [],
  onTopicAdded,
}: Props) {
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [topic, setTopic] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [isNoteMode, setIsNoteMode] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [agents, setAgents] = useState<Agent[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { actionLoading, error, setError, handleAssign, handleClose, handleReturnToBot, handleMarkSpam, handleUnmarkSpam, handleReopen, handleDelete } =
    useInboxChatActions({ detail, currentAgent, setDetail, onConversationUpdate });

  // Fetch agents list for participant picker
  useEffect(() => {
    if (!showParticipants) return;
    apiClient.get<Agent[]>('/agents').then((res) => setAgents(res.data)).catch(() => {});
  }, [showParticipants]);

  // Fetch conversation detail when selection changes
  useEffect(() => {
    if (!conversationId) { setDetail(null); return; }
    setLoading(true);
    setError(null);
    apiClient
      .get<ConversationDetail>(`/conversations/${conversationId}`)
      .then((res) => { setDetail(res.data); setTopic(res.data.topic ?? null); })
      .catch(() => setError('Không thể tải hội thoại. Vui lòng thử lại.'))
      .finally(() => setLoading(false));
  }, [conversationId]);

  // Handle incoming WebSocket events
  // NOTE: `detail` must NOT be in the dependency array — it causes infinite
  // re-renders because we call setDetail inside. Use functional updater instead.
  useEffect(() => {
    if (!lastWsMessage) return;

    if (lastWsMessage.type === 'new_message') {
      const newMsg = lastWsMessage.message as Message;
      setDetail((prev) => {
        if (!prev || lastWsMessage.conversation_id !== prev.id) return prev;
        // Deduplicate: skip if message already exists
        if (prev.messages.some((m) => m.id === newMsg.id)) return prev;
        return { ...prev, messages: [...prev.messages, newMsg], last_message: newMsg.content };
      });
    }

    if (lastWsMessage.type === 'conversation_updated') {
      const updated = lastWsMessage.data as Partial<ConversationDetail>;
      setDetail((prev) => {
        if (!prev || lastWsMessage.conversation_id !== prev.id) return prev;
        return { ...prev, ...updated };
      });
    }
  }, [lastWsMessage]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [detail?.messages]);

  async function handleSend() {
    const trimmed = inputValue.trim();
    if (!trimmed || !detail) return;

    if (isNoteMode) {
      // Save as internal note on the visitor profile, not as a chat message
      try {
        const visitorRes = await apiClient.get<import('../../types').Visitor>(`/visitors/${detail.visitor_id}`);
        const existingNotes = visitorRes.data.notes ?? '';
        const timestamp = new Date().toLocaleString('vi-VN');
        const agentName = currentAgent?.full_name ?? 'Agent';
        const separator = existingNotes ? '\n' : '';
        const appendedNotes = `${existingNotes}${separator}[${timestamp} - ${agentName}] ${trimmed}`;
        await apiClient.patch(`/visitors/${detail.visitor_id}`, { notes: appendedNotes });
        setInputValue('');
        onNoteAdded?.();
      } catch {
        setError('Không thể lưu ghi chú. Vui lòng thử lại.');
      }
      return;
    }

    sendWsMessage({ type: 'message', conversation_id: detail.id, content: trimmed });
    setInputValue('');
  }

  const canSend =
    detail?.status === 'agent' &&
    currentAgent !== null &&
    detail.assigned_agent_id === currentAgent.id;

  if (!conversationId) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-gray-50 text-gray-400 text-sm gap-2">
        <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center">
          <Send size={22} className="text-gray-300" />
        </div>
        <span>Chọn một hội thoại để xem chi tiết</span>
      </div>
    );
  }

  if (loading) {
    return <div className="flex-1 flex items-center justify-center bg-gray-50 text-gray-400 text-sm">Đang tải...</div>;
  }

  if (!detail) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50 text-red-400 text-sm">
        {error || 'Không tìm thấy hội thoại'}
      </div>
    );
  }

  const visitorLabel = detail.visitor_name || 'Khách vô danh';

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-gray-50 min-w-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-white border-b border-gray-200 flex-shrink-0 gap-3">
        {/* Visitor name + assigned agent indicator */}
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-gray-900 truncate">{visitorLabel}</div>
          {detail.assigned_agent_name && (
            <div className="text-[10px] text-gray-400 truncate">
              Đang xử lý bởi:{' '}
              <span className="text-blue-600 font-medium">{detail.assigned_agent_name}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          {/* Topic icon-only */}
          <InboxChatTopicButton
            conversationId={detail.id}
            currentTopic={topic}
            topics={topics}
            onTopicSaved={(t) => {
              setTopic(t);
              setDetail((prev) => prev ? { ...prev, topic: t } : prev);
              onConversationUpdate({ id: detail.id, topic: t });
            }}
            onTopicAdded={onTopicAdded}
          />

          {/* Team assign icon-only */}
          {TEAMS_ENABLED && (
            <InboxChatTeamButton
              conversationId={detail.id}
              currentTeamId={detail.assigned_team_id ?? null}
              currentTeamName={detail.assigned_team_name ?? null}
              onTeamSaved={(teamId, teamName) => {
                setDetail((prev) =>
                  prev ? { ...prev, assigned_team_id: teamId, assigned_team_name: teamName } : prev
                );
                onConversationUpdate({
                  id: detail.id,
                  assigned_team_id: teamId,
                  assigned_team_name: teamName,
                });
              }}
            />
          )}

          {/* Close icon-only */}
          {detail.status !== 'closed' && detail.status !== 'spam' && (
            <button
              onClick={handleClose}
              disabled={actionLoading}
              className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-green-600 border border-gray-200 rounded-lg hover:border-green-300 transition-colors disabled:opacity-50"
              title="Đóng hội thoại"
            >
              <CheckCircle size={14} />
            </button>
          )}

          {/* Reopen — visible when closed or spam */}
          {(detail.status === 'closed' || detail.status === 'spam') && (
            <button
              onClick={handleReopen}
              disabled={actionLoading}
              className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-blue-600 border border-gray-200 rounded-lg hover:border-blue-300 transition-colors disabled:opacity-50"
              title="Mở lại hội thoại"
            >
              <RotateCcw size={14} />
            </button>
          )}

          {/* Spam icon-only */}
          {detail.status === 'spam' ? (
            <button
              onClick={handleUnmarkSpam}
              disabled={actionLoading}
              className="w-7 h-7 flex items-center justify-center text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50"
              title="Bỏ spam"
            >
              <AlertOctagon size={14} />
            </button>
          ) : (
            <button
              onClick={handleMarkSpam}
              disabled={actionLoading}
              className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-red-500 border border-gray-200 rounded-lg hover:border-red-300 transition-colors disabled:opacity-50"
              title="Đánh dấu spam"
            >
              <AlertOctagon size={14} />
            </button>
          )}

          {/* Delete */}
          <button
            onClick={async () => {
              if (!confirm('Bạn có chắc muốn xóa hội thoại này? Hành động không thể hoàn tác.')) return;
              const ok = await handleDelete();
              if (ok && detail) onConversationDeleted?.(detail.id);
            }}
            disabled={actionLoading}
            className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-red-600 border border-gray-200 rounded-lg hover:border-red-300 transition-colors disabled:opacity-50"
            title="Xóa hội thoại"
          >
            <Trash2 size={14} />
          </button>

          {/* Participants avatar — near action buttons */}
          <div className="relative">
            <button
              onClick={() => setShowParticipants((v) => !v)}
              className="w-7 h-7 rounded-full bg-blue-500 flex items-center justify-center text-white text-[10px] font-bold hover:ring-2 hover:ring-blue-300 transition-all"
              title="Người tham gia"
            >
              {detail.assigned_agent_name
                ? detail.assigned_agent_name.split(' ').map((w) => w[0]).slice(-2).join('').toUpperCase()
                : '?'}
            </button>
            {showParticipants && (
              <div className="absolute right-0 top-9 z-50 bg-white border border-gray-200 rounded-lg shadow-lg w-56 py-2">
                <div className="flex items-center justify-between px-3 pb-2 border-b border-gray-100">
                  <span className="text-xs font-semibold text-gray-600">Người tham gia</span>
                  <button onClick={() => setShowParticipants(false)} className="text-gray-400 hover:text-gray-600">
                    <X size={12} />
                  </button>
                </div>
                <div className="flex items-center gap-2 px-3 py-2">
                  <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-[9px] font-bold text-gray-500">
                    AI
                  </div>
                  <div>
                    <div className="text-xs font-medium text-gray-700">Bot AI</div>
                    <div className="text-[10px] text-gray-400">Trợ lý tự động</div>
                  </div>
                </div>
                {detail.assigned_agent_name && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-blue-50">
                    <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-[9px] font-bold text-white">
                      {detail.assigned_agent_name.split(' ').map((w) => w[0]).slice(-2).join('').toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-gray-700 truncate">{detail.assigned_agent_name}</div>
                      <div className="text-[10px] text-blue-500">Đang xử lý</div>
                    </div>
                  </div>
                )}
                <div className="border-t border-gray-100 mt-1 pt-1">
                  <div className="px-3 py-1 flex items-center gap-1 text-[10px] text-gray-400 font-semibold uppercase">
                    <UserPlus size={10} />
                    <span>Phân công cho</span>
                  </div>
                  {agents
                    .filter((a) => a.is_active && a.id !== detail.assigned_agent_id)
                    .map((a) => (
                      <button
                        key={a.id}
                        onClick={() => {
                          handleAssign(a.id, a.full_name);
                          setShowParticipants(false);
                        }}
                        disabled={actionLoading}
                        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-50 transition-colors text-left disabled:opacity-50"
                      >
                        <div className="w-6 h-6 rounded-full bg-gray-400 flex items-center justify-center text-[9px] font-bold text-white">
                          {a.full_name.split(' ').map((w) => w[0]).slice(-2).join('').toUpperCase()}
                        </div>
                        <div className="text-xs text-gray-700 truncate">{a.full_name}</div>
                      </button>
                    ))}
                  {agents.filter((a) => a.is_active && a.id !== detail.assigned_agent_id).length === 0 && (
                    <div className="px-3 py-2 text-[10px] text-gray-400 italic">Không có nhân viên khác</div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Nhận xử lý / Trả về bot — right next to participants */}
          {detail.status === 'bot' && (
            <button
              onClick={() => handleAssign()}
              disabled={actionLoading}
              className="text-xs text-white bg-blue-600 hover:bg-blue-700 rounded-lg px-3 py-1.5 font-medium transition-colors disabled:opacity-50"
            >
              {actionLoading ? 'Đang xử lý...' : 'Nhận xử lý'}
            </button>
          )}

          {detail.status === 'agent' && detail.assigned_agent_id === currentAgent?.id && (
            <button
              onClick={handleReturnToBot}
              disabled={actionLoading}
              className="text-xs text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg px-3 py-1.5 font-medium transition-colors disabled:opacity-50"
            >
              {actionLoading ? '...' : 'Trả về bot'}
            </button>
          )}
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="bg-red-50 text-red-600 text-xs px-4 py-2 border-b border-red-100 flex-shrink-0">
          {error}
        </div>
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto py-2">
        {!detail.messages || detail.messages.length === 0 ? (
          <div className="text-center text-gray-400 text-sm mt-10">Chưa có tin nhắn nào</div>
        ) : (
          detail.messages.map((msg) => <InboxMessageBubble key={msg.id} message={msg} />)
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Info bar — assigned to another agent */}
      {detail.status === 'agent' && !canSend && (
        <div className="px-4 py-2.5 bg-amber-50 border-t border-amber-200 text-xs text-amber-700 text-center flex-shrink-0">
          Hội thoại này đang được nhân viên khác xử lý
        </div>
      )}

      {/* Message input — only when current agent can send */}
      {(canSend || detail.status === 'bot') && (
        <InboxMessageInput
          value={inputValue}
          onChange={setInputValue}
          onSend={handleSend}
          isNoteMode={isNoteMode}
          onSetNoteMode={setIsNoteMode}
          canSend={canSend}
        />
      )}
    </div>
  );
}
