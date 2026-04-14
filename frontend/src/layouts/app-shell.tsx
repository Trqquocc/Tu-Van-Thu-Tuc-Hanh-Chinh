import { Outlet, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/auth-context';
import SidebarNavigation from '../components/sidebar-navigation';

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
    <div className="flex h-screen overflow-hidden bg-surface">
      <SidebarNavigation />
      <main className="flex-1 overflow-auto min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
