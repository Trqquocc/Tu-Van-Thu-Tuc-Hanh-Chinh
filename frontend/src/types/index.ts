export interface OrganizationBrief {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  status: string;
}

export interface Agent {
  id: string;
  email: string;
  full_name: string;
  role: string;
  /** NULL = super_admin global (no home org). */
  organization_id: string | null;
  /** Home organization, included by /auth/me. */
  organization?: OrganizationBrief | null;
  /** super_admin only — currently impersonated org id. */
  acting_org_id?: string | null;
  /** super_admin only — currently impersonated org details. */
  acting_organization?: OrganizationBrief | null;
  is_active: boolean;
  totp_enabled?: boolean;
}

export interface Conversation {
  id: string;
  visitor_id: string;
  assigned_agent_id: string | null;
  assigned_agent_name: string | null;
  assigned_team_id?: string | null;
  assigned_team_name?: string | null;
  status: 'bot' | 'agent' | 'closed' | 'spam';
  source?: 'web' | 'facebook' | 'zalo';
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  visitor_name: string | null;
  visitor_avatar: string | null;
  last_message: string | null;
  unread_count: number;
  topic: string | null;
  visitor_labels: string[];
  channel_id: string | null;
  channel_name: string | null;
}

export interface AgentTeam {
  id: string;
  name: string;
  description: string | null;
  /** Auto-created default department per organization — cannot be deleted. */
  is_default?: boolean;
  member_count: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface AgentTeamMember {
  id: string;
  agent_id: string;
  email: string;
  full_name: string;
  role: string;
  avatar_url: string | null;
  joined_at: string | null;
}

export interface AgentTeamChannel {
  id: string;
  channel_id: string;
  channel_name: string;
  header_title: string;
  is_active: boolean;
}

export interface AgentTeamDetail extends AgentTeam {
  members: AgentTeamMember[];
  channels: AgentTeamChannel[];
}

export type VisitorType = 'guest' | 'lead' | 'customer';

export interface Visitor {
  id: string;
  session_id: string;
  name: string | null;
  type: VisitorType;
  phone: string | null;
  email: string | null;
  country: string | null;
  city: string | null;
  timezone: string | null;
  gender: string | null;
  birthday: string | null;
  labels: string[];
  notes: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface Message {
  id: string;
  conversation_id?: string;
  sender_type: 'visitor' | 'bot' | 'agent';
  sender_id?: string;
  sender_name?: string;
  content: string;
  created_at: string;
}

export interface ConversationDetail extends Conversation {
  messages: Message[];
}

export interface LeadFormFields {
  name: boolean;
  phone: boolean;
  email: boolean;
}

export interface WidgetConfig {
  id?: string;
  channel_name?: string;
  welcome_message: string;
  suggested_questions: string[];
  header_title: string;
  header_subtitle: string;
  theme_color: string;
  widget_position: string;
  is_active?: boolean;
  // Lead form / customer info collection
  lead_form_mode?: 'disabled' | 'skippable' | 'non-skippable';
  lead_form_intro?: string;
  lead_form_fields?: LeadFormFields;
  gdpr_enabled?: boolean;
  gdpr_text?: string;
}
