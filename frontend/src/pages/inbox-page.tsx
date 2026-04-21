import { useEffect, useState, useCallback } from 'react';
import { Conversation, ConversationDetail } from '../types';
import apiClient from '../api/api-client';
import { useAuth } from '../contexts/auth-context';
import { useWebSocket } from '../hooks/use-websocket';
import InboxFilterSidebar, {
  ChannelInfo,
  InboxFilters,
  StatusTab,
  TeamInfo,
  DEFAULT_TOPICS,
} from '../components/inbox/inbox-filter-sidebar';
import teamsApi from '../api/teams-api';
import { TEAMS_ENABLED } from '../config/feature-flags';
import { ColoredItem } from '../components/inbox/inbox-filter-add-item-form';
import InboxConversationList from '../components/inbox/inbox-conversation-list';
import InboxChatArea from '../components/inbox/inbox-chat-area';
import InboxCustomerProfile from '../components/inbox/inbox-customer-profile';
import { playNotificationSound } from '../utils/notification-sound';
import { startTabTitleFlash, stopTabTitleFlash } from '../utils/tab-title-notifier';

const DEFAULT_FILTERS: InboxFilters = {
  statusTab: 'open',
  assignee: 'all',
  label: null,
  topic: null,
  channel: null,
  source: 'all',
  team: null,
};

// Map UI status tab to conversation status values
const STATUS_TAB_MAP: Record<StatusTab, Conversation['status'][]> = {
  open: ['bot', 'agent'],
  closed: ['closed'],
  spam: ['spam'],
};

export default function InboxPage() {
  const { currentAgent } = useAuth();
  const { lastMessage, sendMessage } = useWebSocket();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filters, setFilters] = useState<InboxFilters>(DEFAULT_FILTERS);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [channels, setChannels] = useState<ChannelInfo[]>([]);
  const [teams, setTeams] = useState<TeamInfo[]>([]);
  const [topics, setTopics] = useState<ColoredItem[]>(DEFAULT_TOPICS);
  const [profileRefreshKey, setProfileRefreshKey] = useState(0);

  // Fetch conversation list, channels, and teams on mount
  useEffect(() => {
    setLoadError(null);
    apiClient
      .get<Conversation[]>('/conversations')
      .then((res) => setConversations(res.data))
      .catch(() => setLoadError('Không thể tải danh sách hội thoại.'));

    apiClient
      .get<ChannelInfo[]>('/widget-config/channels')
      .then((res) => setChannels(res.data))
      .catch(() => { /* non-critical */ });

    if (TEAMS_ENABLED) {
      teamsApi
        .list()
        .then((rows) => setTeams(rows.map((t) => ({ id: t.id, name: t.name }))))
        .catch(() => { /* non-critical — empty team filter is OK */ });
    }
  }, []);

  // Handle WebSocket: new message updates list metadata
  useEffect(() => {
    if (!lastMessage) return;

    if (lastMessage.type === 'new_message') {
      const convId = lastMessage.conversation_id as string;
      const content = (lastMessage.message as { content?: string })?.content ?? '';
      const senderType = (lastMessage.message as { sender_type?: string })?.sender_type;
      const addedLabel = lastMessage.auto_label_added as string | null | undefined;
      setConversations((prev) => {
        const updated = prev.map((c) => {
          if (c.id !== convId) return c;
          const nextLabels =
            addedLabel && !(c.visitor_labels || []).includes(addedLabel)
              ? [...(c.visitor_labels || []), addedLabel]
              : c.visitor_labels;
          return {
            ...c,
            last_message: content,
            updated_at: new Date().toISOString(),
            unread_count: c.id === selectedId ? c.unread_count : c.unread_count + 1,
            visitor_labels: nextLabels,
          };
        });
        // Sort: most recently updated first
        updated.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
        // Play sound for visitor/bot messages (not agent's own)
        if (senderType === 'visitor' || senderType === 'bot') {
          playNotificationSound();
          const totalUnread = updated.reduce((sum, c) => sum + c.unread_count, 0);
          if (totalUnread > 0) startTabTitleFlash(totalUnread);
        }
        return updated;
      });
    }

    if (lastMessage.type === 'conversation_updated') {
      const convId = lastMessage.conversation_id as string;
      const patch: Partial<Conversation> = {};
      if (lastMessage.status) patch.status = lastMessage.status as Conversation['status'];
      if ('assigned_agent_id' in lastMessage) patch.assigned_agent_id = lastMessage.assigned_agent_id as string | null;
      if ('assigned_team_id' in lastMessage) patch.assigned_team_id = lastMessage.assigned_team_id as string | null;
      if ('assigned_team_name' in lastMessage) patch.assigned_team_name = lastMessage.assigned_team_name as string | null;
      setConversations((prev) => {
        const existing = prev.find((c) => c.id === convId);
        if (existing) {
          return prev.map((c) => (c.id === convId ? { ...c, ...patch } : c));
        }
        // Row was hidden before (team scope) but is now visible to us — drop
        // the update silently; backend will push `new_conversation` if needed.
        return prev;
      });
    }

    if (lastMessage.type === 'conversation_deleted') {
      const convId = lastMessage.conversation_id as string;
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (selectedId === convId) setSelectedId(null);
    }

    if (lastMessage.type === 'new_conversation' && lastMessage.data) {
      const newConv = lastMessage.data as Conversation;
      setConversations((prev) => {
        if (prev.find((c) => c.id === newConv.id)) return prev;
        return [newConv, ...prev];
      });
    }
  }, [lastMessage, selectedId]);

  // Apply filters to conversation list
  const filteredConversations = conversations.filter((c) => {
    // Status tab filter
    const allowedStatuses = STATUS_TAB_MAP[filters.statusTab];
    if (allowedStatuses.length > 0 && !allowedStatuses.includes(c.status)) return false;

    // Assignee filter
    if (filters.assignee === 'unassigned' && c.assigned_agent_id !== null) return false;
    if (filters.assignee === 'me' && c.assigned_agent_id !== currentAgent?.id) return false;

    // Topic filter (single-select)
    if (filters.topic && c.topic !== filters.topic) return false;

    // Label filter (single-select)
    if (filters.label) {
      const vLabels = c.visitor_labels ?? [];
      if (!vLabels.includes(filters.label)) return false;
    }

    // Channel filter (single-select)
    if (filters.channel && c.channel_name !== filters.channel) return false;
    if (filters.source !== 'all' && (c.source ?? 'web') !== filters.source) return false;

    // Team filter
    if (filters.team === 'unassigned' && c.assigned_team_id) return false;
    if (filters.team && filters.team !== 'unassigned' && c.assigned_team_id !== filters.team) return false;

    return true;
  });

  // Counts for sidebar badges
  const totalCount = conversations.filter((c) =>
    STATUS_TAB_MAP[filters.statusTab].length === 0
      ? false
      : STATUS_TAB_MAP[filters.statusTab].includes(c.status)
  ).length;

  const unassignedCount = conversations.filter(
    (c) =>
      STATUS_TAB_MAP['open'].includes(c.status) && c.assigned_agent_id === null
  ).length;

  // Callback for chat area to update list on conversation status change
  const handleConversationUpdate = useCallback(
    (updated: Partial<ConversationDetail> & { id: string }) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c))
      );
    },
    []
  );

  // Mark conversation as read when selected; stop flash if no more unread
  function handleSelect(id: string) {
    setSelectedId(id);
    setConversations((prev) => {
      const updated = prev.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c));
      const remaining = updated.reduce((sum, c) => sum + c.unread_count, 0);
      if (remaining === 0) stopTabTitleFlash();
      return updated;
    });
  }

  // Derive dynamic title based on active filters — show combined values
  const titleParts: string[] = [];
  if (filters.label) titleParts.push(filters.label);
  if (filters.topic) titleParts.push(filters.topic);
  if (filters.channel && titleParts.length === 0) titleParts.push(filters.channel);
  const listTitle = titleParts.length > 0 ? titleParts.join(' · ') : 'Hội thoại';

  const selectedConversation = conversations.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="flex h-full overflow-hidden">
      {/* Zone 1: Filter sidebar */}
      <InboxFilterSidebar
        filters={filters}
        onChange={setFilters}
        totalCount={totalCount}
        unassignedCount={unassignedCount}
        channels={channels}
        teams={teams}
        topics={topics}
        onTopicsChange={setTopics}
      />

      {/* Zone 2: Conversation list */}
      <InboxConversationList
        conversations={filteredConversations}
        selectedId={selectedId}
        onSelect={handleSelect}
        title={listTitle}
      />

      {/* Zone 3: Chat area */}
      {loadError ? (
        <div className="flex-1 flex items-center justify-center text-red-400 text-sm bg-gray-50">
          {loadError}
        </div>
      ) : (
        <InboxChatArea
          conversationId={selectedId}
          currentAgent={currentAgent}
          lastWsMessage={lastMessage}
          sendWsMessage={sendMessage}
          onConversationUpdate={handleConversationUpdate}
          onNoteAdded={() => setProfileRefreshKey((k) => k + 1)}
          onConversationDeleted={(id) => {
            setConversations((prev) => prev.filter((c) => c.id !== id));
            setSelectedId(null);
          }}
          topics={topics.map((t) => t.name)}
          onTopicAdded={(name) => {
            if (!topics.find((t) => t.name === name)) {
              setTopics((prev) => [...prev, { name, color: '#6B7280' }]);
            }
          }}
        />
      )}

      {/* Zone 4: Customer profile */}
      <InboxCustomerProfile
        key={profileRefreshKey}
        conversation={selectedConversation}
        onLabelsChange={(convId, labels) => {
          setConversations((prev) =>
            prev.map((c) => (c.id === convId ? { ...c, visitor_labels: labels } : c))
          );
        }}
        onVisitorChange={(convId, visitor) => {
          // Keep conversation list in sync with freshly edited visitor info
          // (name shows in the list row; labels already handled via onLabelsChange).
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convId
                ? {
                    ...c,
                    visitor_name: visitor.name ?? c.visitor_name,
                    visitor_labels: visitor.labels ?? c.visitor_labels,
                  }
                : c
            )
          );
        }}
      />
    </div>
  );
}
