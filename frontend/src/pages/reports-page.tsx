// Reports page: left sidebar navigation + content panels
import { useState } from 'react';
import { Users, MessageSquare, BarChart3, User, Inbox, Star } from 'lucide-react';
import ReportsCustomerTraffic from '../components/reports/reports-customer-traffic';
import ReportsConversations from '../components/reports/reports-conversations';
import ReportsTeamPerformance from '../components/reports/reports-team-performance';
import ReportsIndividualPerformance from '../components/reports/reports-individual-performance';
import ReportsUserReports from '../components/reports/reports-user-reports';
import ReportsFeedback from '../components/reports/reports-feedback';
import { useCapabilities } from '../contexts/capabilities-context';

type ReportView = 'customer' | 'conversations' | 'team' | 'individual' | 'inbox' | 'feedback';

interface SidebarItem {
  id: ReportView;
  label: string;
  icon: React.ElementType;
  group: string;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { id: 'customer', label: 'Khách hàng', icon: Users, group: 'Lưu lượng' },
  { id: 'conversations', label: 'Hội thoại', icon: MessageSquare, group: 'Lưu lượng' },
  { id: 'feedback', label: 'Đánh giá phản hồi', icon: Star, group: 'Lưu lượng' },
  { id: 'team', label: 'Báo cáo nhóm', icon: BarChart3, group: 'Hiệu suất' },
  { id: 'individual', label: 'Báo cáo của bạn', icon: User, group: 'Hiệu suất' },
  { id: 'inbox', label: 'Báo cáo nội bộ', icon: Inbox, group: 'Nội bộ' },
];

const GROUPS = ['Lưu lượng', 'Hiệu suất', 'Nội bộ'];

const CONTENT_MAP: Record<ReportView, React.ComponentType> = {
  customer: ReportsCustomerTraffic,
  conversations: ReportsConversations,
  team: ReportsTeamPerformance,
  individual: ReportsIndividualPerformance,
  inbox: ReportsUserReports,
  feedback: ReportsFeedback,
};

const TITLES: Record<ReportView, string> = {
  customer: 'Báo cáo khách hàng',
  conversations: 'Báo cáo hội thoại',
  team: 'Báo cáo nhóm',
  individual: 'Báo cáo của bạn',
  inbox: 'Báo cáo nội bộ',
  feedback: 'Đánh giá phản hồi',
};

export default function ReportsPage() {
  const { has, role } = useCapabilities();
  const [active, setActive] = useState<ReportView>('customer');

  // Filter sidebar items by capability
  const isVisible = (id: ReportView): boolean => {
    if (id === 'team') {
      // Role 3 needs capability; admin/manager always
      if (role === 'agent') return has('report.view_team_performance');
      return true;
    }
    if (id === 'inbox') {
      // Submit ticket (role 3) or handle tickets (admin/manager)
      return has('report.submit') || role === 'admin' || role === 'manager';
    }
    return true;
  };

  const ActiveComponent = CONTENT_MAP[active];

  return (
    <div className="flex h-full">
      {/* Left sidebar */}
      <aside className="w-52 flex-shrink-0 bg-white border-r border-gray-100 py-4 overflow-y-auto">
        <div className="px-4 mb-4">
          <h2 className="text-base font-bold text-gray-900">Báo cáo</h2>
        </div>
        {GROUPS.map((group) => (
          <div key={group} className="mb-4">
            <p className="px-4 mb-1 text-xs font-semibold text-gray-400 uppercase tracking-wider">
              {group}
            </p>
            {SIDEBAR_ITEMS.filter((i) => i.group === group && isVisible(i.id)).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActive(item.id)}
                  className={[
                    'w-full flex items-center gap-2.5 px-4 py-2 text-sm transition-colors',
                    active === item.id
                      ? 'bg-blue-50 text-blue-700 font-medium border-r-2 border-blue-600'
                      : 'text-gray-600 hover:bg-gray-50',
                  ].join(' ')}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </aside>

      {/* Main content */}
      <div className="flex-1 overflow-y-auto bg-gray-50">
        <div className="bg-white border-b border-gray-100 px-6 py-4">
          <h1 className="text-base font-bold text-gray-900">{TITLES[active]}</h1>
        </div>
        <ActiveComponent />
      </div>
    </div>
  );
}
