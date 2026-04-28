/**
 * API client for super-admin endpoints (/api/super-admin/*).
 * Only callable by users with role=super_admin.
 */
import apiClient from './api-client';

// ─── Domain types ────────────────────────────────────────────────────────────

export type OrgStatus = 'active' | 'locked' | 'deleted';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  notes: string | null;
  status: OrgStatus;
  agent_count: number;
  conversation_count: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface OrgAdmin {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface DashboardStats {
  total_organizations: number;
  active_organizations: number;
  total_agents: number;
  conversations_last_30d: number;
  top_organizations: Array<{
    id: string;
    name: string;
    slug: string;
    conversation_count: number;
    agent_count: number;
  }>;
}

export interface ImpersonateResponse {
  access_token: string;
  token_type: string;
  acting_org: {
    id: string;
    name: string;
    slug: string;
    logo_url: string | null;
    status: string;
  };
}

export interface ExitImpersonateResponse {
  access_token: string;
  token_type: string;
}

// ─── Payloads ─────────────────────────────────────────────────────────────────

export interface CreateOrganizationPayload {
  name: string;
  slug: string;
  logo_url?: string | null;
  notes?: string | null;
  admin_email: string;
  admin_full_name: string;
}

export interface PatchOrganizationPayload {
  name?: string;
  logo_url?: string | null;
  notes?: string | null;
}

export interface CreateOrgAdminPayload {
  email: string;
  full_name: string;
}

// ─── Response wrappers ────────────────────────────────────────────────────────

export interface CreateOrganizationResponse {
  org: Organization;
  admin: OrgAdmin;
  temp_password: string;
}

export interface CreateOrgAdminResponse {
  admin: OrgAdmin;
  temp_password: string;
}

export interface ResetOrgAdminPasswordResponse {
  temp_password: string;
}

// ─── API functions ────────────────────────────────────────────────────────────

export async function listOrganizations(includeDeleted = false): Promise<Organization[]> {
  const res = await apiClient.get<Organization[]>('/super-admin/organizations', {
    params: includeDeleted ? { include_deleted: true } : undefined,
  });
  return res.data;
}

export async function createOrganization(
  payload: CreateOrganizationPayload
): Promise<CreateOrganizationResponse> {
  const res = await apiClient.post<CreateOrganizationResponse>(
    '/super-admin/organizations',
    payload
  );
  return res.data;
}

export async function getOrganization(id: string): Promise<Organization> {
  const res = await apiClient.get<Organization>(`/super-admin/organizations/${id}`);
  return res.data;
}

export async function patchOrganization(
  id: string,
  payload: PatchOrganizationPayload
): Promise<Organization> {
  const res = await apiClient.patch<Organization>(`/super-admin/organizations/${id}`, payload);
  return res.data;
}

export async function lockOrganization(id: string): Promise<Organization> {
  const res = await apiClient.post<Organization>(`/super-admin/organizations/${id}/lock`);
  return res.data;
}

export async function unlockOrganization(id: string): Promise<Organization> {
  const res = await apiClient.post<Organization>(`/super-admin/organizations/${id}/unlock`);
  return res.data;
}

export async function softDeleteOrganization(id: string): Promise<Organization> {
  const res = await apiClient.delete<Organization>(`/super-admin/organizations/${id}`);
  return res.data;
}

export async function restoreOrganization(id: string): Promise<Organization> {
  const res = await apiClient.post<Organization>(`/super-admin/organizations/${id}/restore`);
  return res.data;
}

export async function listOrgAdmins(orgId: string): Promise<OrgAdmin[]> {
  const res = await apiClient.get<OrgAdmin[]>(`/super-admin/organizations/${orgId}/admins`);
  return res.data;
}

export async function createOrgAdmin(
  orgId: string,
  payload: CreateOrgAdminPayload
): Promise<CreateOrgAdminResponse> {
  const res = await apiClient.post<CreateOrgAdminResponse>(
    `/super-admin/organizations/${orgId}/admins`,
    payload
  );
  return res.data;
}

export async function resetOrgAdminPassword(
  orgId: string,
  adminId: string
): Promise<ResetOrgAdminPasswordResponse> {
  const res = await apiClient.post<ResetOrgAdminPasswordResponse>(
    `/super-admin/organizations/${orgId}/admins/${adminId}/reset-password`
  );
  return res.data;
}

export async function impersonate(orgId: string): Promise<ImpersonateResponse> {
  const res = await apiClient.post<ImpersonateResponse>(
    `/super-admin/impersonate/${orgId}`
  );
  return res.data;
}

export async function exitImpersonate(): Promise<ExitImpersonateResponse> {
  const res = await apiClient.post<ExitImpersonateResponse>('/super-admin/impersonate/exit');
  return res.data;
}

export async function getDashboard(): Promise<DashboardStats> {
  const res = await apiClient.get<DashboardStats>('/super-admin/dashboard');
  return res.data;
}
