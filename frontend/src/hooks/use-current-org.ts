import { useAuth } from '../contexts/auth-context';
import { OrganizationBrief } from '../types';
import { DEFAULT_APP_NAME } from '../lib/branding';

/**
 * Returns the org currently in scope:
 *   - super_admin impersonating → acting_organization
 *   - org_admin / manager / agent → organization (home org)
 *   - super_admin global view → null
 */
export function useCurrentOrg(): OrganizationBrief | null {
  const { currentAgent } = useAuth();
  if (!currentAgent) return null;
  return currentAgent.acting_organization ?? currentAgent.organization ?? null;
}

/** Display name for the current scope; falls back to default brand. */
export function useBrandName(): string {
  const org = useCurrentOrg();
  return org?.name ?? DEFAULT_APP_NAME;
}

/** Logo URL for the current org, or null if none. */
export function useBrandLogo(): string | null {
  const org = useCurrentOrg();
  return org?.logo_url ?? null;
}
