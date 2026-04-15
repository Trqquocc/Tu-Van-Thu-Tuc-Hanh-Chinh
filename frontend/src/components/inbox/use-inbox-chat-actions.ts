import { useState } from 'react';
import { Agent, ConversationDetail } from '../../types';
import apiClient from '../../api/api-client';

interface Options {
  detail: ConversationDetail | null;
  currentAgent: Agent | null;
  setDetail: React.Dispatch<React.SetStateAction<ConversationDetail | null>>;
  onConversationUpdate: (conv: Partial<ConversationDetail> & { id: string }) => void;
}

/**
 * Encapsulates assign / close / return-to-bot actions for the inbox chat area.
 * Returns action handlers and shared actionLoading / error state.
 */
export function useInboxChatActions({ detail, currentAgent, setDetail, onConversationUpdate }: Options) {
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAssign(targetAgentId?: string, targetAgentName?: string) {
    if (!detail) return;
    setActionLoading(true);
    setError(null);
    try {
      const body = targetAgentId ? { agent_id: targetAgentId } : {};
      await apiClient.patch(`/conversations/${detail.id}/assign`, body);
      const agentId = targetAgentId ?? currentAgent?.id ?? null;
      const agentName = targetAgentName ?? currentAgent?.full_name ?? null;
      setDetail((prev) =>
        prev ? { ...prev, status: 'agent', assigned_agent_id: agentId, assigned_agent_name: agentName } : prev
      );
      onConversationUpdate({ id: detail.id, status: 'agent', assigned_agent_id: agentId, assigned_agent_name: agentName });
    } catch {
      setError('Không thể phân công. Vui lòng thử lại.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleClose() {
    if (!detail) return;
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.patch(`/conversations/${detail.id}/close`);
      const now = new Date().toISOString();
      setDetail((prev) => prev ? { ...prev, status: 'closed', closed_at: now } : prev);
      onConversationUpdate({ id: detail.id, status: 'closed', closed_at: now });
    } catch {
      setError('Không thể đóng hội thoại. Vui lòng thử lại.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReturnToBot() {
    if (!detail) return;
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.patch(`/conversations/${detail.id}/return-to-bot`);
      setDetail((prev) => prev ? { ...prev, status: 'bot', assigned_agent_id: null, assigned_agent_name: null } : prev);
      onConversationUpdate({ id: detail.id, status: 'bot', assigned_agent_id: null });
    } catch {
      setError('Không thể trả về bot. Vui lòng thử lại.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleMarkSpam() {
    if (!detail) return;
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.patch(`/conversations/${detail.id}/mark-spam`);
      setDetail((prev) => prev ? { ...prev, status: 'spam', assigned_agent_id: null, assigned_agent_name: null } : prev);
      onConversationUpdate({ id: detail.id, status: 'spam', assigned_agent_id: null });
    } catch {
      setError('Không thể đánh dấu spam. Vui lòng thử lại.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleUnmarkSpam() {
    if (!detail) return;
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.patch(`/conversations/${detail.id}/unmark-spam`);
      setDetail((prev) => prev ? { ...prev, status: 'bot' } : prev);
      onConversationUpdate({ id: detail.id, status: 'bot' });
    } catch {
      setError('Không thể bỏ đánh dấu spam. Vui lòng thử lại.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReopen() {
    if (!detail) return;
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.patch(`/conversations/${detail.id}/reopen`);
      setDetail((prev) => prev ? { ...prev, status: 'bot', assigned_agent_id: null, assigned_agent_name: null, closed_at: null } : prev);
      onConversationUpdate({ id: detail.id, status: 'bot', assigned_agent_id: null });
    } catch {
      setError('Không thể mở lại hội thoại. Vui lòng thử lại.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDelete() {
    if (!detail) return;
    setActionLoading(true);
    setError(null);
    try {
      await apiClient.delete(`/conversations/${detail.id}`);
      onConversationUpdate({ id: detail.id, status: 'closed' } as any);
      setDetail(null);
      return true; // signal to parent to deselect
    } catch {
      setError('Không thể xóa hội thoại. Vui lòng thử lại.');
      return false;
    } finally {
      setActionLoading(false);
    }
  }

  return { actionLoading, error, setError, handleAssign, handleClose, handleReturnToBot, handleMarkSpam, handleUnmarkSpam, handleReopen, handleDelete };
}
