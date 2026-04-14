export interface LeadFormFields {
  name: boolean;
  phone: boolean;
  email: boolean;
}

export interface WidgetConfig {
  id?: string;
  welcome_message: string;
  suggested_questions: string[];
  header_title: string;
  header_subtitle: string;
  theme_color: string;
  widget_position: string;
  lead_form_mode?: 'disabled' | 'skippable' | 'non-skippable';
  lead_form_intro?: string;
  lead_form_fields?: LeadFormFields;
  gdpr_enabled?: boolean;
  gdpr_text?: string;
}

export interface ChatMessage {
  id: string;
  sender_type: 'visitor' | 'bot' | 'agent';
  content: string;
  created_at: string;
  isStreaming?: boolean;
}

export interface WsMessage {
  type: 'message' | 'stream' | 'typing' | 'status_change';
  sender_type?: string;
  content?: string;
  id?: string;
  status?: string;
}
