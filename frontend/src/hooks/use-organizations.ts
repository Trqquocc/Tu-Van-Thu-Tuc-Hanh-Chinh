/**
 * Simple async wrappers for super-admin organization data.
 * No react-query — project uses plain useState/useEffect pattern.
 * Re-exports API functions for convenience and exposes typed wrappers.
 */
export {
  listOrganizations,
  createOrganization,
  getOrganization,
  patchOrganization,
  lockOrganization,
  unlockOrganization,
  softDeleteOrganization,
  restoreOrganization,
  listOrgAdmins,
  createOrgAdmin,
  resetOrgAdminPassword,
  getDashboard,
  impersonate,
  exitImpersonate,
} from '../api/super-admin-api';

export type {
  Organization,
  OrgAdmin,
  OrgStatus,
  DashboardStats,
  CreateOrganizationPayload,
  PatchOrganizationPayload,
  CreateOrgAdminPayload,
  CreateOrganizationResponse,
  CreateOrgAdminResponse,
  ResetOrgAdminPasswordResponse,
  ImpersonateResponse,
} from '../api/super-admin-api';
