import React, { createContext, useContext, useEffect, useState } from 'react';

import { useNavigate } from 'react-router-dom';
import { Agent } from '../types';
import apiClient, { TOKEN_KEY } from '../api/api-client';
import {
  impersonate as apiImpersonate,
  exitImpersonate as apiExitImpersonate,
} from '../api/super-admin-api';

/**
 * Login response from backend.
 * - Normal success: `access_token` set
 * - Needs 2FA code: `requires_2fa=true, temp_token` set
 * - Must setup 2FA (forced by admin policy): `must_setup_2fa=true, temp_token` set
 */
interface LoginResponse {
  access_token?: string;
  token_type?: string;
  requires_2fa?: boolean;
  must_setup_2fa?: boolean;
  temp_token?: string;
}

export type LoginStepResult =
  | { kind: 'done' }
  | { kind: 'requires_2fa'; temp_token: string }
  | { kind: 'must_setup_2fa'; temp_token: string };

interface AuthContextValue {
  currentAgent: Agent | null;
  isLoading: boolean;
  login: (identifier: string, password: string) => Promise<LoginStepResult>;
  completeAccessToken: (token: string) => Promise<void>;
  logout: () => void;
  /** super_admin: impersonate an org → saves new token → navigates to /inbox */
  switchOrg: (orgId: string) => Promise<void>;
  /** super_admin: exit impersonation → saves new token → navigates to /super-admin/organizations */
  exitImpersonate: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentAgent, setCurrentAgent] = useState<Agent | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setIsLoading(false);
      return;
    }
    apiClient
      .get<Agent>('/auth/me')
      .then((res) => setCurrentAgent(res.data))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setIsLoading(false));
  }, []);

  async function login(identifier: string, password: string): Promise<LoginStepResult> {
    const isEmail = identifier.includes('@');
    const payload = isEmail
      ? { email: identifier.trim(), password }
      : { phone: identifier.trim(), password };

    const res = await apiClient.post<LoginResponse>('/auth/login', payload);
    const data = res.data;

    if (data.requires_2fa && data.temp_token) {
      return { kind: 'requires_2fa', temp_token: data.temp_token };
    }
    if (data.must_setup_2fa && data.temp_token) {
      return { kind: 'must_setup_2fa', temp_token: data.temp_token };
    }
    if (data.access_token) {
      await completeAccessToken(data.access_token);
      return { kind: 'done' };
    }
    throw new Error('Invalid login response');
  }

  async function completeAccessToken(token: string): Promise<void> {
    localStorage.setItem(TOKEN_KEY, token);
    const meRes = await apiClient.get<Agent>('/auth/me');
    setCurrentAgent(meRes.data);
    navigate('/inbox', { replace: true });
  }

  function logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    setCurrentAgent(null);
    navigate('/login', { replace: true });
  }

  async function switchOrg(orgId: string): Promise<void> {
    const res = await apiImpersonate(orgId);
    localStorage.setItem(TOKEN_KEY, res.access_token);
    const meRes = await apiClient.get<Agent>('/auth/me');
    setCurrentAgent(meRes.data);
    navigate('/inbox', { replace: true });
  }

  async function exitImpersonate(): Promise<void> {
    const res = await apiExitImpersonate();
    localStorage.setItem(TOKEN_KEY, res.access_token);
    const meRes = await apiClient.get<Agent>('/auth/me');
    setCurrentAgent(meRes.data);
    navigate('/super-admin/organizations', { replace: true });
  }

  return (
    <AuthContext.Provider value={{ currentAgent, isLoading, login, completeAccessToken, logout, switchOrg, exitImpersonate }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
