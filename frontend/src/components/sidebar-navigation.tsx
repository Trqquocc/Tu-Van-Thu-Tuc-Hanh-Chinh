import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  MessageSquare,
  Users,
  BarChart3,
  UserCog,
  UsersRound,
  Radio,
  BookOpen,
  GitBranch,
  Settings,
  LogOut,
  AppWindow,
  ChevronDown,
  Building2,
  LayoutDashboard,
} from 'lucide-react';
import { useAuth } from '../contexts/auth-context';
import { useCapabilities } from '../contexts/capabilities-context';
import { useWebSocket } from '../hooks/use-websocket';
import { useBrandName, useBrandLogo, useCurrentOrg } from '../hooks/use-current-org';
import { APP_VERSION, APP_TAGLINE_FALLBACK } from '../lib/branding';
import SidebarAssigneeSection from './sidebar-assignee-section';
import OrgSwitcher from './super-admin/org-switcher';
import { TEAMS_ENABLED } from '../config/feature-flags';
import { ROLE_LABELS, Role } from '../config/permissions';

type AllowedRoles = Array<Role>;
interface NavItem {
  label: string;
  path: string;
  icon: React.ElementType;
  /** If set, restrict to these roles. Defaults to all. */
  allow?: AllowedRoles;
  /** If set, restrict by capability key (OR with role allow list). */
  capability?: string;
}

const WORK_ITEMS: NavItem[] = [
  { label: 'Hộp thư đến', path: '/inbox', icon: MessageSquare },
  { label: 'Khách hàng', path: '/customers', icon: Users },
  { label: 'Báo cáo', path: '/reports', icon: BarChart3 },
  { label: 'Thành viên', path: '/agents', icon: UserCog, allow: ['admin', 'manager'] },
  ...(TEAMS_ENABLED
    ? [{ label: 'Phòng ban', path: '/teams', icon: UsersRound, allow: ['admin'] } as NavItem]
    : []),
];

/** Items only visible to super_admin — rendered in a separate "Hệ thống" section. */
const SYSTEM_ITEMS: NavItem[] = [
  { label: 'Đơn vị', path: '/super-admin/organizations', icon: Building2, allow: ['super_admin'] },
  { label: 'Dashboard hệ thống', path: '/super-admin/dashboard', icon: LayoutDashboard, allow: ['super_admin'] },
];

const TOOL_ITEMS: NavItem[] = [
  { label: 'Kênh', path: '/channels', icon: Radio, allow: ['admin'] },
  { label: 'Kho tri thức', path: '/knowledge-base', icon: BookOpen, capability: 'kb.view' },
  { label: 'Quy trình', path: '/workflow', icon: GitBranch, allow: ['admin'] },
  { label: 'Kết nối', path: '/connections', icon: AppWindow, allow: ['admin'] },
];

function NavItemLink({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      className={({ isActive }) =>
        [
          'flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium',
          'transition-all duration-200 relative group',
          isActive
            ? 'bg-white/[0.12] text-white border-l-2 border-blue-400 pl-[9px] shadow-sm'
            : 'text-white/60 hover:text-white hover:bg-white/[0.07] border-l-2 border-transparent',
        ].join(' ')
      }
    >
      <Icon size={15} strokeWidth={1.8} className="flex-shrink-0" />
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
    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 shadow-sm shadow-blue-500/30">
      {initials}
    </div>
  );
}

export default function SidebarNavigation() {
  const { currentAgent, logout } = useAuth();
  const { isConnected } = useWebSocket();
  const { has } = useCapabilities();
  const role = (currentAgent?.role || 'agent') as Role;
  const [toolsOpen, setToolsOpen] = useState(true);
  const brandName = useBrandName();
  const brandLogo = useBrandLogo();
  const currentOrg = useCurrentOrg();
  // super_admin global view: no org in scope (neither home nor acting)
  const isSuperAdminGlobal = role === 'super_admin' && currentOrg === null;
  // Subtitle: "Đa tenant · v3.1.0" for global view, "· v3.1.0" for org scope
  const subtitle = isSuperAdminGlobal
    ? `${APP_TAGLINE_FALLBACK} · ${APP_VERSION}`
    : APP_VERSION;

  const isVisible = (item: NavItem): boolean => {
    if (item.allow && !item.allow.includes(role)) return false;
    if (item.capability && !has(item.capability)) return false;
    return true;
  };
  const visibleWorkItems = WORK_ITEMS.filter(isVisible);
  const visibleToolItems = TOOL_ITEMS.filter(isVisible);
  const visibleSystemItems = SYSTEM_ITEMS.filter(isVisible);

  return (
    <aside
      className="w-48 flex-shrink-0 flex flex-col overflow-hidden text-[12px]"
      style={{
        background: 'linear-gradient(180deg, #3a3858 0%, #2e2c47 40%, #272540 100%)',
      }}
    >
      {/* Brand */}
      <div className="px-3 py-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          {brandLogo ? (
            <img src={brandLogo} alt="" className="w-7 h-7 rounded-lg object-cover flex-shrink-0" />
          ) : (
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center flex-shrink-0 shadow-sm shadow-blue-500/30">
              <span className="text-white text-xs font-extrabold">
                {brandName.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
          <div className="min-w-0">
            <div className="text-white text-xs font-bold leading-tight tracking-tight truncate">
              {brandName}
            </div>
            <div className="text-white/35 text-[10px]">{subtitle}</div>
          </div>
        </div>
      </div>

      {/* Connection status with pulse animation when connected */}
      <div className="px-3 py-2 flex items-center gap-2 border-b border-white/[0.06]">
        <span className="relative flex-shrink-0 w-2 h-2">
          {isConnected && (
            <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-60" />
          )}
          <span
            className={[
              'relative block w-2 h-2 rounded-full',
              isConnected
                ? 'bg-emerald-400 shadow-sm shadow-emerald-400/50'
                : 'bg-red-400',
            ].join(' ')}
          />
        </span>
        <span className="text-[10px] text-white/35">
          {isConnected ? 'Đã kết nối' : 'Mất kết nối'}
        </span>
      </div>

      {/* Main navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 scrollbar-thin">
        {/* Group 1: Work */}
        <div className="space-y-0.5 mb-5">
          {visibleWorkItems.map((item) => (
            <NavItemLink key={item.path} item={item} />
          ))}
        </div>

        {/* Group 2: Tools — collapsible */}
        {visibleToolItems.length > 0 && (
          <div className="mb-5">
            <button
              type="button"
              onClick={() => setToolsOpen((prev) => !prev)}
              className="w-full flex items-center justify-between px-2.5 mb-1 group cursor-pointer"
            >
              <p className="text-[10px] font-semibold text-white/30 uppercase tracking-wider select-none group-hover:text-white/50 transition-colors duration-150">
                Công cụ
              </p>
              <ChevronDown
                size={11}
                className={[
                  'text-white/25 group-hover:text-white/45 transition-all duration-300',
                  toolsOpen ? 'rotate-0' : '-rotate-90',
                ].join(' ')}
              />
            </button>

            {/* Smooth collapse via max-height transition */}
            <div
              className="space-y-0.5 overflow-hidden transition-all duration-300 ease-in-out"
              style={{ maxHeight: toolsOpen ? `${visibleToolItems.length * 40}px` : '0px' }}
            >
              {visibleToolItems.map((item) => (
                <NavItemLink key={item.path} item={item} />
              ))}
            </div>
          </div>
        )}

        {/* Group 3: System — super_admin only */}
        {visibleSystemItems.length > 0 && (
          <div className="mb-5">
            <p className="text-[10px] font-semibold text-white/30 uppercase tracking-wider px-2.5 mb-1 select-none">
              Hệ thống
            </p>
            <div className="space-y-0.5">
              {visibleSystemItems.map((item) => (
                <NavItemLink key={item.path} item={item} />
              ))}
            </div>
          </div>
        )}

        {/* Group 4: Assignees */}
        <SidebarAssigneeSection />
      </nav>

      {/* Bottom: agent info + settings + logout */}
      <div className="border-t border-white/[0.06] p-2 space-y-0.5">
        {/* Agent info with status indicator */}
        {currentAgent && (
          <div className="flex items-center gap-2 px-2 py-2 rounded-lg bg-white/[0.05] mb-1">
            <div className="relative flex-shrink-0">
              <AgentAvatar name={currentAgent.full_name} />
              {/* Status dot reflects real-time WebSocket connection */}
              <span
                className={[
                  'absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-[#2e2c47] shadow-sm',
                  isConnected ? 'bg-emerald-400' : 'bg-gray-400',
                ].join(' ')}
                title={isConnected ? 'Đang online' : 'Mất kết nối'}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-white text-[11px] font-semibold truncate leading-tight">
                {currentAgent.full_name}
              </div>
              <div className="text-white/35 text-[10px]">
                {ROLE_LABELS[role]}
              </div>
            </div>
          </div>
        )}

        {/* Org switcher — super_admin only */}
        <OrgSwitcher />

        {/* Settings link */}
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            [
              'flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium',
              'transition-all duration-200 border-l-2',
              isActive
                ? 'bg-white/[0.12] text-white border-blue-400 pl-[9px] shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/[0.07] border-transparent',
            ].join(' ')
          }
        >
          <Settings size={15} strokeWidth={1.8} />
          <span>Cài đặt</span>
        </NavLink>

        {/* Logout */}
        <button
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[11px] text-white/40 hover:text-white hover:bg-white/[0.07] transition-all duration-200 cursor-pointer"
        >
          <LogOut size={13} strokeWidth={1.8} />
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
  );
}
