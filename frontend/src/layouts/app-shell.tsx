import { Outlet, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/auth-context';
import SidebarNavigation from '../components/sidebar-navigation';
import ImpersonateBanner from '../components/super-admin/impersonate-banner';

export default function AppShell() {
  const { currentAgent, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center text-gray-400 text-sm">
        Đang khởi động...
      </div>
    );
  }

  if (!currentAgent) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-surface">
      {/* Impersonate banner — visible only when super_admin is acting as an org */}
      <ImpersonateBanner />
      <div className="flex flex-1 overflow-hidden min-h-0">
        <SidebarNavigation />
        <main className="flex-1 overflow-auto min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
