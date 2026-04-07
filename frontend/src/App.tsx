import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/auth-context';
import AppShell from './layouts/app-shell';
import LoginPage from './pages/login-page';
import InboxPage from './pages/inbox-page';
import CustomersPage from './pages/customers-page';
import ReportsPage from './pages/reports-page';
import AgentsPage from './pages/agents-page';
import ChannelsPage from './pages/channels-page';
import KnowledgeBasePage from './pages/knowledge-base-page';
import WorkflowPage from './pages/workflow-page';
import SettingsPage from './pages/settings-page';
import TestSessionPage from './pages/test-session-page';
import WidgetDemoPage from './pages/widget-demo-page';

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
            <Route path="/agents" element={<AgentsPage />} />
            <Route path="/channels" element={<ChannelsPage />} />
            <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
            <Route path="/workflow" element={<WorkflowPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/test-session" element={<TestSessionPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/inbox" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
