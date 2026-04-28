/**
 * Permission keys mirror — KEEP IN SYNC with backend/app/services/permissions.py
 *
 * This file has no logic — purely a static key registry + Vietnamese labels
 * grouped for the Role 2 toggle panel.
 */

export type Role = 'super_admin' | 'admin' | 'manager' | 'agent';

/** True if role can do anything (toàn quyền hệ thống hoặc toàn quyền đơn vị). */
export const isFullAccessRole = (r: Role | string | undefined | null): boolean =>
  r === 'super_admin' || r === 'admin';

export type FeatureKey =
  // Conversations
  | 'conversation.view_all'
  | 'conversation.close'
  | 'conversation.mark_spam'
  | 'conversation.reopen'
  | 'conversation.reply'
  | 'conversation.hard_delete'
  // Visitors
  | 'visitor.view_guest'
  | 'visitor.view_lead'
  | 'visitor.view_customer'
  | 'visitor.add_label'
  | 'visitor.add_note'
  | 'visitor.view_history'
  | 'visitor.hard_delete'
  // Knowledge base
  | 'kb.view'
  | 'kb.edit'
  // Reports
  | 'report.submit'
  | 'report.view_team_performance'
  | 'report.personal'
  | 'report.handle_inbox'
  // Management
  | 'agent.create'
  | 'agent.enable_disable.role2'
  | 'agent.enable_disable.role3'
  | 'agent.reset_password'
  | 'agent.delete'
  | 'permission.manage_role2'
  | 'permission.manage_role3'
  | 'channel.manage'
  | 'bot.view_credentials'
  | 'audit.view.role3'
  | 'audit.view.all';

export interface CapabilityResponse {
  role: Role;
  organization_id: string | null;
  acting_org_id: string | null;
  capabilities: Record<string, boolean>;
  overrides: Record<string, boolean>;
}

/** Grouped labels for the Role 2 toggle panel (only togglable keys). */
export const PERMISSION_GROUPS: Array<{
  title: string;
  keys: Array<{ key: string; label: string }>;
}> = [
  {
    title: 'Hội thoại',
    keys: [
      { key: 'conversation.view_all', label: 'Xem tất cả hội thoại (không chỉ được assign)' },
      { key: 'conversation.close', label: 'Đóng hội thoại' },
      { key: 'conversation.mark_spam', label: 'Đánh dấu spam' },
      { key: 'conversation.reopen', label: 'Mở lại hội thoại đã đóng' },
    ],
  },
  {
    title: 'Khách hàng',
    keys: [
      { key: 'visitor.view_guest', label: 'Xem khách vãng lai' },
      { key: 'visitor.view_lead', label: 'Xem khách tiềm năng' },
      { key: 'visitor.view_customer', label: 'Xem khách hàng' },
      { key: 'visitor.add_label', label: 'Dán nhãn' },
      { key: 'visitor.add_note', label: 'Ghi chú nội bộ' },
      { key: 'visitor.view_history', label: 'Xem hoạt động khách' },
    ],
  },
  {
    title: 'Kho tri thức',
    keys: [{ key: 'kb.view', label: 'Xem kho tri thức' }],
  },
  {
    title: 'Báo cáo',
    keys: [
      { key: 'report.submit', label: 'Gửi report lên Role 2' },
      { key: 'report.view_team_performance', label: 'Xem hiệu suất cả nhóm + cá nhân' },
    ],
  },
];

export const MANAGER_CONFIG_LABELS: Record<string, string> = {
  'report.team_performance_show_names':
    'Hiển thị tên nhân viên trong báo cáo hiệu suất nhóm',
};

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: 'Quản trị hệ thống',
  admin: 'Quản trị viên đơn vị',
  manager: 'Quản lý',
  agent: 'Nhân viên',
};
