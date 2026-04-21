import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/auth-context';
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

/** Redirect non-admin users to inbox */
function AdminOnly({ children }: { children: React.ReactNode }) {
  const { currentAgent } = useAuth();
  if (currentAgent?.role !== 'admin') return <Navigate to="/inbox" replace />;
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
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/widget-demo" element={<WidgetDemoPage />} />
          <Route element={<AppShell />}>
            <Route index element={<Navigate to="/inbox" replace />} />
            <Route path="/inbox" element={<InboxPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/agents" element={<AdminOnly><AgentsPage /></AdminOnly>} />
            {TEAMS_ENABLED && (
              <Route path="/teams" element={<AdminOnly><TeamsPage /></AdminOnly>} />
            )}
            <Route path="/channels" element={<AdminOnly><ChannelsOrFbRedirect /></AdminOnly>} />
            <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
            <Route path="/workflow" element={<WorkflowPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/connections" element={<AdminOnly><ConnectionsPage /></AdminOnly>} />
            <Route path="/connections/:id" element={<AdminOnly><ConnectionDetailPage /></AdminOnly>} />
            {/* Legacy redirect: old /settings/facebook-apps* → /connections */}
            <Route path="/settings/facebook-apps" element={<Navigate to="/connections" replace />} />
            <Route path="/settings/facebook-apps/:id" element={<Navigate to="/connections" replace />} />
            <Route path="/test-session" element={<TestSessionPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/inbox" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
