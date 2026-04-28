// Settings page: left menu (personal + org groups) + tab content panels
import { useState } from 'react';
import { useAuth } from '../contexts/auth-context';
import { useBrandName } from '../hooks/use-current-org';
import SettingsProfileTab from '../components/settings/settings-profile-tab';
import SettingsPreferencesTab from '../components/settings/settings-preferences-tab';
import SettingsOrganizationTab from '../components/settings/settings-organization-tab';
import SettingsBusinessHoursTab from '../components/settings/settings-business-hours-tab';
import SettingsMembersTab from '../components/settings/settings-members-tab';
import SettingsCollaborationTab from '../components/settings/settings-collaboration-tab';
import SettingsChannelsTab from '../components/settings/settings-channels-tab';
import SettingsCustomerTab from '../components/settings/settings-customer-tab';
import SettingsConversationTab from '../components/settings/settings-conversation-tab';
import SettingsTranslationTab from '../components/settings/settings-translation-tab';
import SettingsBillingTab from '../components/settings/settings-billing-tab';
import SettingsDeveloperTab from '../components/settings/settings-developer-tab';
import SettingsSecurityTab from '../components/settings/settings-security-tab';
import SettingsSmtpTab from '../components/settings/settings-smtp-tab';
import SettingsPermissionsTab from '../components/settings/settings-permissions-tab';

type SettingsTab =
  | 'profile' | 'preferences' | 'security' | 'mobile'
  | 'organization' | 'business-hours' | 'members' | 'permissions' | 'collaboration'
  | 'channels' | 'customer' | 'conversation' | 'translation'
  | 'billing' | 'developer' | 'smtp';

interface MenuItem { id: SettingsTab; label: string; }

const PERSONAL_ITEMS: MenuItem[] = [
  { id: 'profile',      label: 'Hồ sơ' },
  { id: 'preferences',  label: 'Tùy chọn' },
  { id: 'security',     label: 'Bảo mật' },
  { id: 'mobile',       label: 'Ứng dụng di động' },
];

const ORG_ITEMS: MenuItem[] = [
  { id: 'organization',   label: 'Tổ chức' },
  { id: 'business-hours', label: 'Giờ làm việc' },
  { id: 'members',        label: 'Thành viên' },
  { id: 'permissions',    label: 'Phân quyền Nhân viên' },
  { id: 'collaboration',  label: 'Cộng tác' },
  { id: 'channels',       label: 'Kênh kết nối' },
  { id: 'customer',       label: 'Khách hàng' },
  { id: 'conversation',   label: 'Hội thoại' },
  { id: 'translation',    label: 'Bản dịch' },
  { id: 'billing',        label: 'Thanh toán' },
  { id: 'developer',      label: 'Nhà phát triển' },
  { id: 'smtp',           label: 'SMTP & Cảnh báo' },
];

function MobileTab() {
  return (
    <div className="max-w-lg space-y-6">
      <h2 className="text-base font-bold text-gray-900">Ứng dụng di động</h2>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 text-center space-y-4">
        <p className="text-sm text-gray-500">Tải ứng dụng di động để nhận thông báo và phản hồi khách hàng mọi lúc mọi nơi.</p>
        <div className="flex justify-center gap-3">
          <div className="px-4 py-2 bg-gray-900 text-white text-xs rounded-lg font-medium">App Store</div>
          <div className="px-4 py-2 bg-gray-900 text-white text-xs rounded-lg font-medium">Google Play</div>
        </div>
        <p className="text-xs text-gray-400">Sắp ra mắt</p>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { currentAgent } = useAuth();
  const brandName = useBrandName();
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  function renderContent() {
    switch (activeTab) {
      case 'profile':         return <SettingsProfileTab />;
      case 'preferences':     return <SettingsPreferencesTab />;
      case 'security':        return <SettingsSecurityTab />;
      case 'mobile':          return <MobileTab />;
      case 'organization':    return <SettingsOrganizationTab />;
      case 'business-hours':  return <SettingsBusinessHoursTab />;
      case 'members':         return <SettingsMembersTab />;
      case 'permissions':     return <SettingsPermissionsTab />;
      case 'collaboration':   return <SettingsCollaborationTab />;
      case 'channels':        return <SettingsChannelsTab />;
      case 'customer':        return <SettingsCustomerTab />;
      case 'conversation':    return <SettingsConversationTab />;
      case 'translation':     return <SettingsTranslationTab />;
      case 'billing':         return <SettingsBillingTab />;
      case 'developer':       return <SettingsDeveloperTab />;
      case 'smtp':            return <SettingsSmtpTab />;
    }
  }

  return (
    <div className="flex h-full">
      {/* Left menu */}
      <aside className="w-52 flex-shrink-0 bg-white border-r border-gray-100 overflow-y-auto py-4">
        {/* Personal group */}
        <div className="mb-4">
          <p className="px-4 mb-1 text-xs font-semibold text-gray-400 uppercase tracking-wider truncate">
            {currentAgent?.full_name ?? 'Cá nhân'}
          </p>
          {PERSONAL_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={[
                'w-full text-left px-4 py-2.5 text-sm transition-colors',
                activeTab === item.id
                  ? 'bg-blue-50 text-blue-700 font-medium border-r-2 border-blue-600'
                  : 'text-gray-600 hover:bg-gray-50',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Organization group */}
        <div>
          <p className="px-4 mb-1 text-xs font-semibold text-gray-400 uppercase tracking-wider truncate">
            {brandName}
          </p>
          {ORG_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={[
                'w-full text-left px-4 py-2.5 text-sm transition-colors',
                activeTab === item.id
                  ? 'bg-blue-50 text-blue-700 font-medium border-r-2 border-blue-600'
                  : 'text-gray-600 hover:bg-gray-50',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>
      </aside>

      {/* Content */}
      <div className="flex-1 overflow-y-auto bg-gray-50">
        <div className="p-8">
          {renderContent()}
        </div>
      </div>
    </div>
  );
}
