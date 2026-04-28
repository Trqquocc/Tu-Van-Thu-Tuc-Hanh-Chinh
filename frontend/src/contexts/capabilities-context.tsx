/**
 * Capabilities provider — loads {role, capabilities, overrides} from the backend
 * on session start and exposes `useCapabilities().has(key)` for UI gating.
 *
 * Usage in App.tsx: wrap below AuthProvider so it can react to currentAgent.
 * Usage in components:
 *   const { has, role, refresh } = useCapabilities();
 *   {has('conversation.close') && <CloseButton />}
 */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import apiClient from '../api/api-client';
import { CapabilityResponse, isFullAccessRole, Role } from '../config/permissions';
import { useAuth } from './auth-context';

interface CapabilitiesContextValue {
  role: Role | null;
  capabilities: Record<string, boolean>;
  overrides: Record<string, boolean>;
  isLoading: boolean;
  /** True if role=admin, or the capability key is enabled for this role. */
  has: (key: string) => boolean;
  /** Re-fetch after a toggle change. */
  refresh: () => Promise<void>;
}

const CapabilitiesContext = createContext<CapabilitiesContextValue | null>(null);

export function CapabilitiesProvider({ children }: { children: React.ReactNode }) {
  const { currentAgent } = useAuth();
  const [state, setState] = useState<Omit<CapabilitiesContextValue, 'has' | 'refresh'>>({
    role: null,
    capabilities: {},
    overrides: {},
    isLoading: true,
  });

  const refresh = useCallback(async () => {
    if (!currentAgent) {
      setState({ role: null, capabilities: {}, overrides: {}, isLoading: false });
      return;
    }
    try {
      const res = await apiClient.get<CapabilityResponse>('/me/capabilities');
      setState({
        role: res.data.role,
        capabilities: res.data.capabilities || {},
        overrides: res.data.overrides || {},
        isLoading: false,
      });
    } catch {
      setState((s) => ({ ...s, isLoading: false }));
    }
  }, [currentAgent]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Poll every 60s as fallback for live toggle propagation
  useEffect(() => {
    if (!currentAgent) return;
    const id = setInterval(refresh, 60_000);
    return () => clearInterval(id);
  }, [currentAgent, refresh]);

  const has = useCallback(
    (key: string) => {
      // super_admin + admin (org-level) both have full access.
      if (isFullAccessRole(state.role)) return true;
      return Boolean(state.capabilities[key]);
    },
    [state.role, state.capabilities]
  );

  return (
    <CapabilitiesContext.Provider value={{ ...state, has, refresh }}>
      {children}
    </CapabilitiesContext.Provider>
  );
}

export function useCapabilities(): CapabilitiesContextValue {
  const ctx = useContext(CapabilitiesContext);
  if (!ctx) throw new Error('useCapabilities must be used within CapabilitiesProvider');
  return ctx;
}

/** Render children only if the current user has the capability. */
export function Can({ capability, children, fallback }: {
  capability: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const { has } = useCapabilities();
  return <>{has(capability) ? children : fallback ?? null}</>;
}
