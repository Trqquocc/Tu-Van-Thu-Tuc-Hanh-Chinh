import { useEffect, useState } from 'react';
import { MoreHorizontal, Phone, Mail, Globe, MapPin, Tag, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Conversation, Visitor, VisitorType } from '../../types';
import apiClient from '../../api/api-client';
import { CollapsibleSection, EditableInfoRow } from './inbox-profile-info-row';
import InboxProfileLabels from './inbox-profile-labels';
import InboxProfileActivities from './inbox-profile-activities';
import CitizenProfileSection from '../customers/citizen-profile-section';

interface Props {
  conversation: Conversation | null;
  onLabelsChange?: (conversationId: string, labels: string[]) => void;
  /** Fires when any visitor field is edited (name/phone/email/...) so the
   *  conversation list can refresh its visitor_name / cached preview fields. */
  onVisitorChange?: (conversationId: string, visitor: Visitor) => void;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .filter(Boolean)
    .slice(-2)
    .join('')
    .toUpperCase();
}

export default function InboxCustomerProfile({ conversation, onLabelsChange, onVisitorChange }: Props) {
  const navigate = useNavigate();
  const [visitor, setVisitor] = useState<Visitor | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  // Messages for activities come from conversation detail; fetch separately
  const [messages, setMessages] = useState<import('../../types').Message[]>([]);

  useEffect(() => {
    if (!conversation) {
      setVisitor(null);
      setMessages([]);
      return;
    }

    // Fetch visitor profile
    setLoading(true);
    setError(null);
    apiClient
      .get<Visitor>(`/visitors/${conversation.visitor_id}`)
      .then((res) => setVisitor(res.data))
      .catch(() => setError('Không thể tải thông tin khách'))
      .finally(() => setLoading(false));

    // Fetch conversation detail to get messages for activities
    apiClient
      .get<{ messages: import('../../types').Message[] }>(`/conversations/${conversation.id}`)
      .then((res) => setMessages(res.data.messages ?? []))
      .catch(() => { /* non-critical — activities section will show empty */ });
  }, [conversation?.id, conversation?.visitor_id]);

  if (!conversation) {
    return (
      <div className="w-[240px] flex-shrink-0 bg-white border-l border-gray-200 flex items-center justify-center text-gray-400 text-xs">
        Chọn hội thoại để xem thông tin
      </div>
    );
  }

  const visitorName = visitor?.name || conversation.visitor_name || 'Khách vô danh';

  const TYPE_LABELS: Record<VisitorType, { label: string; color: string; bg: string }> = {
    guest: { label: 'Khách vãng lai', color: 'bg-yellow-100 text-yellow-700', bg: '#FEF3C7' },
    lead: { label: 'Tiềm năng', color: 'bg-blue-100 text-blue-700', bg: '#DBEAFE' },
    customer: { label: 'Khách hàng', color: 'bg-purple-100 text-purple-700', bg: '#EDE9FE' },
  };
  const visitorType = (visitor?.type || 'guest') as VisitorType;
  const typeInfo = TYPE_LABELS[visitorType];

  /** Patch arbitrary visitor field and sync state + list. */
  async function patchField(patch: Partial<Visitor>) {
    if (!visitor) return;
    try {
      const res = await apiClient.patch<Visitor>(`/visitors/${visitor.id}`, patch);
      setVisitor(res.data);
      if (conversation) onVisitorChange?.(conversation.id, res.data);
    } catch {
      // Silently fail — keep user's typed value on screen
    }
  }

  async function handleTypeChange(newType: VisitorType) {
    if (!visitor || newType === visitor.type) return;
    await patchField({ type: newType });
  }

  async function handleNoteBlur(notes: string) {
    await patchField({ notes: notes || null } as Partial<Visitor>);
  }

  /** Build an onSave handler for a given editable contact field. */
  function saveField(key: 'phone' | 'email' | 'country' | 'city') {
    return async (value: string) => {
      const trimmed = value.trim();
      await patchField({ [key]: trimmed || null } as Partial<Visitor>);
    };
  }

  return (
    <div className="w-[240px] flex-shrink-0 flex flex-col h-full bg-white border-l border-gray-200 overflow-y-auto">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-200">
        <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
          {visitor?.avatar_url ? (
            <img src={visitor.avatar_url} alt={visitorName} className="w-8 h-8 rounded-full object-cover" />
          ) : (
            getInitials(visitorName)
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-gray-900 truncate">{visitorName}</div>
          {loading ? (
            <div className="text-[10px] text-gray-400">Đang tải...</div>
          ) : error ? (
            <div className="text-[10px] text-red-400">Lỗi tải dữ liệu</div>
          ) : (
            <select
              value={visitorType}
              onChange={(e) => handleTypeChange(e.target.value as VisitorType)}
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium border-0 cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-400 ${typeInfo.color}`}
              style={{ backgroundColor: typeInfo.bg }}
            >
              {(Object.keys(TYPE_LABELS) as VisitorType[]).map((t) => (
                <option key={t} value={t}>{TYPE_LABELS[t].label}</option>
              ))}
            </select>
          )}
        </div>
        <div className="relative flex-shrink-0">
          <button
            onClick={() => setShowMenu((v) => !v)}
            className="p-1 text-gray-400 hover:text-gray-600 rounded transition-colors"
          >
            <MoreHorizontal size={16} />
          </button>
          {showMenu && (
            <div className="absolute right-0 top-7 z-50 bg-white border border-gray-200 rounded-lg shadow-lg w-44 py-1">
              <button
                onClick={() => {
                  setShowMenu(false);
                  navigate(`/customers?visitor=${visitor?.id ?? conversation?.visitor_id}`);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50 transition-colors text-left"
              >
                <ExternalLink size={12} />
                Xem hồ sơ khách hàng
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="px-4 py-2 text-[11px] text-red-500 bg-red-50 border-b border-red-100">
          {error}
        </div>
      )}

      {/* Information */}
      <CollapsibleSection title="Thông tin">
        <div className="flex items-center gap-2 px-3 py-1.5 text-xs">
          <Tag size={12} className="text-gray-400 flex-shrink-0" />
          <span className="text-gray-500 w-14 flex-shrink-0">Loại</span>
          <select
            value={visitorType}
            onChange={(e) => handleTypeChange(e.target.value as VisitorType)}
            className={`text-xs px-2 py-0.5 rounded-full font-medium border-0 cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-400 ${typeInfo.color}`}
            style={{ backgroundColor: typeInfo.bg }}
          >
            {(Object.keys(TYPE_LABELS) as VisitorType[]).map((t) => (
              <option key={t} value={t}>{TYPE_LABELS[t].label}</option>
            ))}
          </select>
        </div>
        <EditableInfoRow icon={Phone} label="Điện thoại" fieldKey="phone" value={visitor?.phone ?? ''} onSave={saveField('phone')} />
        <EditableInfoRow icon={Mail} label="Email" fieldKey="email" value={visitor?.email ?? ''} onSave={saveField('email')} />
        <EditableInfoRow icon={Globe} label="Quốc gia" fieldKey="country" value={visitor?.country ?? ''} onSave={saveField('country')} />
        <EditableInfoRow icon={MapPin} label="Thành phố" fieldKey="city" value={visitor?.city ?? ''} onSave={saveField('city')} />
      </CollapsibleSection>

      {/* Labels */}
      <CollapsibleSection title="Nhãn khách hàng">
        {visitor ? (
          <InboxProfileLabels
            visitorId={visitor.id}
            labels={visitor.labels}
            onChange={(labels) => {
              setVisitor((prev) => prev ? { ...prev, labels } : prev);
              if (conversation) onLabelsChange?.(conversation.id, labels);
            }}
          />
        ) : (
          <div className="px-4 text-xs text-gray-400 italic">Đang tải...</div>
        )}
      </CollapsibleSection>

      {/* Citizen Profile */}
      <CollapsibleSection title="Chân dung công dân" defaultOpen={false}>
        {visitor && <CitizenProfileSection visitorId={visitor.id} />}
      </CollapsibleSection>

      {/* Notes — sticky note style */}
      <CollapsibleSection title="Ghi chú nội bộ">
        <div className="px-3 pb-1">
          <textarea
            key={visitor?.id}
            defaultValue={visitor?.notes ?? ''}
            onBlur={(e) => handleNoteBlur(e.target.value)}
            placeholder="Thêm ghi chú về khách hàng này..."
            rows={3}
            className="w-full text-xs text-yellow-900 placeholder-yellow-600/50 bg-yellow-50 border border-yellow-200 rounded-lg p-2 resize-none focus:outline-none focus:ring-1 focus:ring-yellow-400"
          />
        </div>
      </CollapsibleSection>

      {/* Activities */}
      <CollapsibleSection title="Hoạt động" defaultOpen={false}>
        <InboxProfileActivities messages={messages} />
      </CollapsibleSection>
    </div>
  );
}
