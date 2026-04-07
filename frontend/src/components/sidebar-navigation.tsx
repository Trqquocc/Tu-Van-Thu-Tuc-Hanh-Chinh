import { NavLink } from 'react-router-dom';
import {
  MessageSquare,
  Users,
  BarChart3,
  UserCog,
  Radio,
  BookOpen,
  GitBranch,
  Settings,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../contexts/auth-context';
import { useWebSocket } from '../hooks/use-websocket';
import SidebarAssigneeSection from './sidebar-assignee-section';

interface NavItem {
  label: string;
  path: string;
  icon: React.ElementType;
}

const WORK_ITEMS: NavItem[] = [
  { label: 'Hộp thư đến', path: '/inbox', icon: MessageSquare },
  { label: 'Khách hàng', path: '/customers', icon: Users },
  { label: 'Báo cáo', path: '/reports', icon: BarChart3 },
  { label: 'Nhân viên', path: '/agents', icon: UserCog },
];

const TOOL_ITEMS: NavItem[] = [
  { label: 'Kênh', path: '/channels', icon: Radio },
  { label: 'Kho tri thức', path: '/knowledge-base', icon: BookOpen },
  { label: 'Quy trình', path: '/workflow', icon: GitBranch },
];

function NavItemLink({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      className={({ isActive }) =>
        [
          'flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-all duration-200',
          isActive
            ? 'bg-[#54517b] text-white shadow-md shadow-[#54517b]/20'
            : 'text-white/70 hover:bg-white/10 hover:text-white',
        ].join(' ')
      }
    >
      <Icon size={16} strokeWidth={1.8} />
      <span>{item.label}</span>
    </NavLink>
  );
}

function AgentAvatar({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .slice(-2)
    .join('')
    .toUpperCase();
  return (
    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 shadow-sm">
      {initials}
    </div>
  );
}

export default function SidebarNavigation() {
  const { currentAgent, logout } = useAuth();
  const { isConnected } = useWebSocket();

  return (
    <aside className="w-48 flex-shrink-0 flex flex-col overflow-hidden bg-sidebar text-[12px]">
      {/* Brand */}
      <div className="px-3 py-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center flex-shrink-0 shadow-sm shadow-blue-500/20">
            <span className="text-white text-xs font-extrabold">T</span>
          </div>
          <div>
            <div className="text-white text-xs font-bold leading-tight">Tư vấn TTHC</div>
            <div className="text-white/40 text-[10px]">TP. Đà Nẵng</div>
          </div>
        </div>
      </div>

      {/* Connection status */}
      <div className="px-3 py-2 flex items-center gap-2 border-b border-white/[0.06]">
        <span
          className={[
            'w-1.5 h-1.5 rounded-full flex-shrink-0',
            isConnected ? 'bg-emerald-400 shadow-sm shadow-emerald-400/40' : 'bg-red-400',
          ].join(' ')}
        />
        <span className="text-[10px] text-white/40">
          {isConnected ? 'Đã kết nối' : 'Mất kết nối'}
        </span>
      </div>

      {/* Main navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 scrollbar-thin">
        {/* Group 1: Work */}
        <div className="space-y-1 mb-5">
          {WORK_ITEMS.map((item) => (
            <NavItemLink key={item.path} item={item} />
          ))}
        </div>

        {/* Group 2: Tools */}
        <div className="mb-5">
          <p className="px-2.5 mb-1.5 text-[10px] font-semibold text-white/30 uppercase tracking-wider select-none">
            Công cụ
          </p>
          <div className="space-y-1">
            {TOOL_ITEMS.map((item) => (
              <NavItemLink key={item.path} item={item} />
            ))}
          </div>
        </div>

        {/* Group 3: Assignees */}
        <SidebarAssigneeSection />
      </nav>

      {/* Bottom: agent info + settings */}
      <div className="border-t border-white/[0.06] p-2 space-y-1">
        {/* Agent info */}
        {currentAgent && (
          <div className="flex items-center gap-2 px-2 py-2 rounded-lg bg-white/[0.04]">
            <AgentAvatar name={currentAgent.full_name} />
            <div className="min-w-0 flex-1">
              <div className="text-white text-[11px] font-semibold truncate">
                {currentAgent.full_name}
              </div>
              <div className="text-white/40 text-[10px]">
                {currentAgent.role === 'admin' ? 'Quản trị viên' : 'Nhân viên'}
              </div>
            </div>
          </div>
        )}

        {/* Settings link */}
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            [
              'flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-all duration-200',
              isActive
                ? 'bg-[#54517b] text-white shadow-md shadow-[#54517b]/20'
                : 'text-white/70 hover:bg-white/10 hover:text-white',
            ].join(' ')
          }
        >
          <Settings size={15} strokeWidth={1.8} />
          <span>Cài đặt</span>
        </NavLink>

        {/* Logout */}
        <button
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[11px] text-white/50 hover:text-white hover:bg-white/10 transition-all duration-200 cursor-pointer"
        >
          <LogOut size={13} strokeWidth={1.8} />
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
  );
}
