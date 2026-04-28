import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/auth-context';
import { CapabilitiesProvider } from './contexts/capabilities-context';
import AppShell from './layouts/app-shell';
import LoginPage from './pages/login-page';
import InboxPage from './pages/inbox-page';
import CustomersPage from './pages/customers-page';
import ReportsPage from './pages/reports-page';
import AgentsPage from './pages/agents-page';
import TeamsPage from './pages/teams-page';
import { TEAMS_ENABLED } from './config/feature-flags';
import ChannelsPage from './pages/channels-page';
import KnowledgeBasePage from './pages/knowledge-base-page';
import WorkflowPage from './pages/workflow-page';
import SettingsPage from './pages/settings-page';
import TestSessionPage from './pages/test-session-page';
import WidgetDemoPage from './pages/widget-demo-page';
import ConnectionsPage from './pages/connections-page';
import ConnectionDetailPage from './pages/connection-detail-page';
import SuperAdminOrganizationsPage from './pages/super-admin-organizations-page';
import SuperAdminOrganizationDetailPage from './pages/super-admin-organization-detail-page';
import SuperAdminDashboardPage from './pages/super-admin-dashboard-page';

type AppRole = 'super_admin' | 'admin' | 'manager' | 'agent';

/** Redirect users whose role is NOT in `allow` to /inbox. */
function RoleGuard({ allow, children }: { allow: Array<AppRole>; children: React.ReactNode }) {
  const { currentAgent } = useAuth();
  const role = (currentAgent?.role || 'agent') as AppRole;
  if (!allow.includes(role)) return <Navigate to="/inbox" replace />;
  return <>{children}</>;
}

/**
 * Guard: if /channels is loaded with legacy FB OAuth callback params
 * (fb_pick, fb_error, connected=zalo), forward them to /connections so the
 * new Connections module can handle them. Plain /channels visits are unaffected.
 */
function ChannelsOrFbRedirect() {
  const loc = useLocation();
  const params = new URLSearchParams(loc.search);
  const hasFbPick = params.has('fb_pick');
  const hasFbError = params.has('fb_error');
  const connectedZalo = params.get('connected') === 'zalo';
  if (hasFbPick || hasFbError || connectedZalo) {
    return <Navigate to={`/connections${loc.search}`} replace />;
  }
  return <ChannelsPage />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CapabilitiesProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/widget-demo" element={<WidgetDemoPage />} />
            <Route element={<AppShell />}>
              <Route index element={<Navigate to="/inbox" replace />} />
              <Route path="/inbox" element={<InboxPage />} />
              <Route path="/customers" element={<CustomersPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route
                path="/agents"
                element={
                  <RoleGuard allow={['admin', 'manager']}>
                    <AgentsPage />
                  </RoleGuard>
                }
              />
              {TEAMS_ENABLED && (
                <Route
                  path="/teams"
                  element={
                    <RoleGuard allow={['admin']}>
                      <TeamsPage />
                    </RoleGuard>
                  }
                />
              )}
              <Route
                path="/channels"
                element={
                  <RoleGuard allow={['admin']}>
                    <ChannelsOrFbRedirect />
                  </RoleGuard>
                }
              />
              <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
              <Route path="/workflow" element={<WorkflowPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route
                path="/connections"
                element={
                  <RoleGuard allow={['admin']}>
                    <ConnectionsPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/connections/:id"
                element={
                  <RoleGuard allow={['admin']}>
                    <ConnectionDetailPage />
                  </RoleGuard>
                }
              />
              {/* Super-admin routes */}
              <Route
                path="/super-admin/organizations"
                element={
                  <RoleGuard allow={['super_admin']}>
                    <SuperAdminOrganizationsPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/super-admin/organizations/:id"
                element={
                  <RoleGuard allow={['super_admin']}>
                    <SuperAdminOrganizationDetailPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/super-admin/dashboard"
                element={
                  <RoleGuard allow={['super_admin']}>
                    <SuperAdminDashboardPage />
                  </RoleGuard>
                }
              />

              {/* Legacy redirect: old /settings/facebook-apps* → /connections */}
              <Route path="/settings/facebook-apps" element={<Navigate to="/connections" replace />} />
              <Route path="/settings/facebook-apps/:id" element={<Navigate to="/connections" replace />} />
              <Route path="/test-session" element={<TestSessionPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/inbox" replace />} />
          </Routes>
        </CapabilitiesProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
