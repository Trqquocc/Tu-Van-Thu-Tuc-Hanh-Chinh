// Mock data for Workflow page

export type TriggerType =
  | 'customer_message' | 'agent_message' | 'conversation_assigned'
  | 'conversation_closed' | 'customer_waiting' | 'agent_waiting'
  | 'website_visit' | 'customer_returns';

export interface WorkflowTrigger {
  type: TriggerType;
  label: string;
}

export interface WorkflowWait {
  enabled: boolean;
  minutes: number;
}

export type ConditionField =
  | 'assigned_agent' | 'conversation_status' | 'topic' | 'last_message_customer'
  | 'time_last_message_customer' | 'last_message_agent' | 'time_last_message_agent'
  | 'message_content' | 'trigger_time' | 'current_url'
  | 'channel_name' | 'integrated_platform'
  | 'customer_label' | 'email' | 'customer_note' | 'customer_type' | 'country' | 'city' | 'timezone';

export type ConditionOperator =
  | 'equals' | 'not_equals' | 'contains' | 'not_contains'
  | 'greater_than' | 'less_than' | 'is_empty' | 'is_not_empty';

export interface WorkflowCondition {
  id: string;
  field: ConditionField;
  operator: ConditionOperator;
  value: string;
}

export type ActionType =
  | 'send_message' | 'send_discount' | 'assign_to' | 'unassign'
  | 'close_conversation' | 'reopen_conversation' | 'mark_spam'
  | 'send_note' | 'add_topic' | 'add_label' | 'remove_label' | 'add_customer_note';

export interface WorkflowAction {
  id: string;
  type: ActionType;
  config: Record<string, string>;
}

export interface WorkflowConfig {
  trigger: WorkflowTrigger | null;
  wait: WorkflowWait;
  conditions: WorkflowCondition[];
  actions: WorkflowAction[];
}

export interface Workflow {
  id: string;
  name: string;
  status: 'active' | 'inactive';
  editedAt: string;
  createdAt: string;
  config: WorkflowConfig;
}

export interface WorkflowTemplate {
  id: string;
  icon: string;
  name: string;
  description: string;
}

export function emptyConfig(): WorkflowConfig {
  return {
    trigger: null,
    wait: { enabled: false, minutes: 5 },
    conditions: [],
    actions: [],
  };
}

export const mockWorkflows: Workflow[] = [
  {
    id: 'w1',
    name: 'Tin nhắn ngoài giờ làm việc',
    status: 'active',
    editedAt: '01/04/2026',
    createdAt: '01/01/2026',
    config: emptyConfig(),
  },
  {
    id: 'w2',
    name: 'Gắn nhãn khách hàng tự động',
    status: 'active',
    editedAt: '28/03/2026',
    createdAt: '15/01/2026',
    config: emptyConfig(),
  },
  {
    id: 'w3',
    name: 'Phân công lại nhân viên online',
    status: 'inactive',
    editedAt: '20/03/2026',
    createdAt: '20/01/2026',
    config: emptyConfig(),
  },
  {
    id: 'w4',
    name: 'Đóng hội thoại không phản hồi',
    status: 'active',
    editedAt: '15/03/2026',
    createdAt: '01/02/2026',
    config: emptyConfig(),
  },
  {
    id: 'w5',
    name: 'Theo dõi khách hàng',
    status: 'inactive',
    editedAt: '10/03/2026',
    createdAt: '10/02/2026',
    config: emptyConfig(),
  },
];

export const workflowTemplates: WorkflowTemplate[] = [
  {
    id: 't1',
    icon: '📄',
    name: 'Trống',
    description: 'Bắt đầu từ một quy trình trống để tùy chỉnh hoàn toàn.',
  },
  {
    id: 't2',
    icon: '🌙',
    name: 'Tin nhắn ngoài giờ làm việc',
    description: 'Tự động gửi tin nhắn khi nhận yêu cầu ngoài giờ hành chính.',
  },
  {
    id: 't3',
    icon: '🏷️',
    name: 'Thêm nhãn khách hàng',
    description: 'Tự động gắn nhãn phân loại cho khách hàng dựa theo điều kiện.',
  },
  {
    id: 't4',
    icon: '🔄',
    name: 'Phân công lại nhân viên online',
    description: 'Tự động chuyển hội thoại đến nhân viên đang trực tuyến.',
  },
  {
    id: 't5',
    icon: '👤',
    name: 'Phân công theo hồ sơ khách hàng',
    description: 'Phân công nhân viên dựa trên thông tin và hồ sơ khách hàng.',
  },
  {
    id: 't6',
    icon: '⏱️',
    name: 'Đóng hội thoại không phản hồi',
    description: 'Tự động đóng các hội thoại khi khách hàng không phản hồi sau thời gian định sẵn.',
  },
  {
    id: 't7',
    icon: '📞',
    name: 'Theo dõi khách hàng',
    description: 'Tự động nhắc nhở theo dõi khách hàng sau khoảng thời gian nhất định.',
  },
  {
    id: 't8',
    icon: '👋',
    name: 'Lời chào trong giờ làm việc',
    description: 'Tự động gửi tin nhắn chào hỏi khách hàng trong giờ hành chính.',
  },
  {
    id: 't9',
    icon: '📧',
    name: 'Ghi chú gửi email khi không phản hồi',
    description: 'Thêm ghi chú nội bộ để gửi email theo dõi khi khách không phản hồi.',
  },
  {
    id: 't10',
    icon: '🚨',
    name: 'Chuyển cho nhân viên người thật',
    description: 'Tự động chuyển hội thoại từ bot sang nhân viên khi cần thiết.',
  },
];
