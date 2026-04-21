// Typed client for /api/teams endpoints (agent groups).
import apiClient from './api-client';
import type { AgentTeam, AgentTeamDetail } from '../types';

export interface TeamCreatePayload {
  name: string;
  description?: string | null;
}

export interface TeamUpdatePayload {
  name?: string;
  description?: string | null;
}

const teamsApi = {
  list: () => apiClient.get<AgentTeam[]>('/teams').then((r) => r.data),

  get: (id: string) => apiClient.get<AgentTeamDetail>(`/teams/${id}`).then((r) => r.data),

  create: (body: TeamCreatePayload) =>
    apiClient.post<AgentTeam>('/teams', body).then((r) => r.data),

  update: (id: string, body: TeamUpdatePayload) =>
    apiClient.patch<AgentTeam>(`/teams/${id}`, body).then((r) => r.data),

  remove: (id: string) => apiClient.delete(`/teams/${id}`).then((r) => r.data),

  addMembers: (id: string, agentIds: string[]) =>
    apiClient
      .post<{ added: number; skipped: number }>(`/teams/${id}/members`, { agent_ids: agentIds })
      .then((r) => r.data),

  removeMember: (id: string, agentId: string) =>
    apiClient.delete(`/teams/${id}/members/${agentId}`).then((r) => r.data),

  addChannels: (id: string, channelIds: string[]) =>
    apiClient
      .post<{ added: number; skipped: number }>(`/teams/${id}/channels`, {
        channel_ids: channelIds,
      })
      .then((r) => r.data),

  removeChannel: (id: string, channelId: string) =>
    apiClient.delete(`/teams/${id}/channels/${channelId}`).then((r) => r.data),
};

export default teamsApi;
