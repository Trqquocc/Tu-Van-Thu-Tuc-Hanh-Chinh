/**
 * API client for the unified Connections resource (/api/connections/*).
 * Replaces facebook-apps-api.ts for all FB + Zalo app management.
 */
import apiClient from './api-client';

export type Platform = 'facebook' | 'zalo';

export interface Connection {
  id: string;
  platform: Platform;
  name: string;
  app_id: string;
  app_secret_set: boolean;
  oa_secret_set: boolean;
  verify_token: string | null;
  webhook_url?: string;
  webhook_subscribed: boolean;
  channel_count: number;
  status?: 'active' | 'disabled';
  created_at: string | null;
  updated_at: string | null;
  meta?: Record<string, unknown>;
}

export interface CreateConnectionPayload {
  platform: Platform;
  name: string;
  app_id: string;
  app_secret: string;
}

export interface UpdateConnectionPayload {
  name?: string;
  app_secret?: string;
  status?: 'active' | 'disabled';
  oa_secret_key?: string;
}

export interface ConnectionStats {
  connection_id: string;
  channel_count: number;
  conversations_total: number;
  messages_total: number;
  messages_24h: number;
  messages_7d: number;
  last_event_at: string | null;
}

export interface LinkedIntegration {
  integration_id: string;
  channel_id: string;
  channel_name: string | null;
  platform: string;
  external_id: string;
  display_name: string | null;
  status: string;
  conversations_count: number;
  messages_count: number;
  last_message_at: string | null;
  token_expires_at: string | null;
}

export async function listConnections(platform?: Platform): Promise<Connection[]> {
  const params = platform ? { platform } : {};
  const res = await apiClient.get<Connection[]>('/connections', { params });
  return res.data;
}

export async function getConnection(id: string): Promise<Connection> {
  const res = await apiClient.get<Connection>(`/connections/${id}`);
  return res.data;
}

export async function createConnection(payload: CreateConnectionPayload): Promise<Connection> {
  const res = await apiClient.post<Connection>('/connections', payload);
  return res.data;
}

export async function updateConnection(
  id: string,
  payload: UpdateConnectionPayload,
): Promise<Connection> {
  const res = await apiClient.put<Connection>(`/connections/${id}`, payload);
  return res.data;
}

export async function deleteConnection(id: string): Promise<void> {
  await apiClient.delete(`/connections/${id}`);
}

export async function getConnectionStats(id: string): Promise<ConnectionStats> {
  const res = await apiClient.get<ConnectionStats>(`/connections/${id}/stats`);
  return res.data;
}

export async function getConnectionIntegrations(id: string): Promise<LinkedIntegration[]> {
  const res = await apiClient.get<LinkedIntegration[]>(`/connections/${id}/integrations`);
  return res.data;
}

export async function regenerateVerifyToken(id: string): Promise<{ verify_token: string }> {
  const res = await apiClient.post<{ verify_token: string }>(
    `/connections/${id}/regenerate-verify-token`,
  );
  return res.data;
}

/** Rebind an existing integration to a different channel. */
export async function updateIntegrationChannel(
  connectionId: string,
  integrationId: string,
  channelId: string,
): Promise<{ message: string; integration_id: string; channel_id: string }> {
  const res = await apiClient.patch<{
    message: string;
    integration_id: string;
    channel_id: string;
  }>(`/connections/${connectionId}/integrations/${integrationId}`, {
    channel_id: channelId,
  });
  return res.data;
}
