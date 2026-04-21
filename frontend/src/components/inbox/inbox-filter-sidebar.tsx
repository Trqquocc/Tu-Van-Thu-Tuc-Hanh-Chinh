import { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, X } from 'lucide-react';
import AddItemForm, { ColoredItem } from './inbox-filter-add-item-form';
import { TEAMS_ENABLED } from '../../config/feature-flags';

export type StatusTab = 'open' | 'closed' | 'spam';
export type AssigneeFilter = 'all' | 'unassigned' | 'me';

export type SourceFilter = 'all' | 'web' | 'facebook' | 'zalo';

export interface InboxFilters {
  statusTab: StatusTab;
  assignee: AssigneeFilter;
  label: string | null;
  topic: string | null;
  channel: string | null;
  source: SourceFilter;
  // Team filter: `null` = don't filter by team; 'unassigned' = only rows
  // without a team; team UUID = that team's rows.
  team: string | null;
}

export interface ChannelInfo {
  id: string;
  channel_name: string;
}

export interface TeamInfo {
  id: string;
  name: string;
}

interface Props {
  filters: InboxFilters;
  onChange: (filters: InboxFilters) => void;
  totalCount: number;
  unassignedCount: number;
  channels: ChannelInfo[];
  topics: ColoredItem[];
  onTopicsChange: (topics: ColoredItem[]) => void;
  teams: TeamInfo[];
}

const DEFAULT_LABELS: ColoredItem[] = [
  { name: 'Sales', color: '#3B82F6' },
  { name: 'Support', color: '#10B981' },
  { name: 'Complaint', color: '#EF4444' },
  { name: 'Positive Feedback', color: '#F59E0B' },
  { name: 'Marketing', color: '#8B5CF6' },
];

export const DEFAULT_TOPICS: ColoredItem[] = [
  { name: 'Đăng ký khai sinh', color: '#06B6D4' },
  { name: 'Cấp phép xây dựng', color: '#F97316' },
  { name: 'Đăng ký kinh doanh', color: '#8B5CF6' },
  { name: 'Thủ tục đất đai', color: '#22C55E' },
  { name: 'Cấp đổi CCCD', color: '#EF4444' },
  { name: 'Hộ tịch & Hộ khẩu', color: '#3B82F6' },
];

function CollapsibleSection({
  title,
  children,
  defaultOpen = true,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="mb-1">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider hover:text-gray-700"
      >
        <span>{title}</span>
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
      </button>
      {open && <div className="px-2 pb-1">{children}</div>}
    </div>
  );
}

function LabelFilterItem({
  item,
  active,
  onToggle,
}: {
  item: ColoredItem;
  active: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className={[
        'w-full flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-sm transition-colors text-left',
        active ? 'font-medium ring-1 ring-blue-400' : 'hover:opacity-80',
      ].join(' ')}
    >
      <span
        className="text-xs px-2 py-0.5 rounded-full font-medium truncate"
        style={{ backgroundColor: item.color + '20', color: item.color }}
      >
        {item.name}
      </span>
    </button>
  );
}

function TopicFilterItem({
  name,
  active,
  onToggle,
}: {
  name: string;
  active: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className={[
        'w-full flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-sm transition-colors text-left',
        active ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700 hover:bg-gray-100',
      ].join(' ')}
    >
      <span className="truncate">{name}</span>
    </button>
  );
}

export default function InboxFilterSidebar({ filters, onChange, totalCount, unassignedCount, channels, topics, onTopicsChange, teams }: Props) {
  const [labels, setLabels] = useState<ColoredItem[]>(DEFAULT_LABELS);
  const [addingLabel, setAddingLabel] = useState(false);
  const [addingTopic, setAddingTopic] = useState(false);

  function setAssignee(assignee: AssigneeFilter) {
    onChange({ ...filters, assignee });
  }

  function selectChannel(name: string) {
    onChange({ ...filters, channel: filters.channel === name ? null : name });
  }

  function selectLabel(name: string) {
    onChange({ ...filters, label: filters.label === name ? null : name, topic: null });
  }

  function selectTopic(name: string) {
    onChange({ ...filters, topic: filters.topic === name ? null : name, label: null });
  }

  function setStatusTab(statusTab: StatusTab) {
    onChange({ ...filters, statusTab });
  }

  function addLabel(item: ColoredItem) {
    if (!labels.find((l) => l.name === item.name)) setLabels([...labels, item]);
    setAddingLabel(false);
  }

  function addTopic(item: ColoredItem) {
    if (!topics.find((t) => t.name === item.name)) onTopicsChange([...topics, item]);
    setAddingTopic(false);
  }

  const assigneeOptions: { value: AssigneeFilter; label: string }[] = [
    { value: 'all', label: 'Tất cả' },
    { value: 'unassigned', label: 'Chưa phân công' },
    { value: 'me', label: 'Của tôi' },
  ];

  return (
    <div className="w-[234px] flex-shrink-0 flex flex-col h-full bg-[#F8FAFC] border-r border-gray-200 overflow-y-auto text-[11px]">
      {/* Status tabs at top */}
      <div className="border-b border-gray-200 flex flex-shrink-0">
        {(['open', 'closed', 'spam'] as StatusTab[]).map((tab) => {
          const tabLabels: Record<StatusTab, string> = { open: 'Mở', closed: 'Đóng', spam: 'Spam' };
          return (
            <button
              key={tab}
              onClick={() => setStatusTab(tab)}
              className={[
                'flex-1 py-2.5 text-xs font-semibold transition-colors',
                filters.statusTab === tab
                  ? 'text-blue-600 border-b-2 border-blue-600 bg-white'
                  : 'text-gray-500 hover:text-gray-700',
              ].join(' ')}
            >
              {tabLabels[tab]}
            </button>
          );
        })}
      </div>

      {/* Top quick filters */}
      <div className="px-2 pt-3 pb-2 border-b border-gray-200">
        <button
          onClick={() => onChange({ ...filters, assignee: 'all' })}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100"
        >
          <span>Tất cả</span>
          <span className="text-xs text-gray-400 bg-gray-200 px-1.5 py-0.5 rounded-full">{totalCount}</span>
        </button>
        <button
          onClick={() => onChange({ ...filters, assignee: 'unassigned' })}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100"
        >
          <span>Chưa phân công</span>
          <span className="text-xs text-gray-400 bg-gray-200 px-1.5 py-0.5 rounded-full">{unassignedCount}</span>
        </button>
      </div>

      {/* Assignee filter */}
      <CollapsibleSection title="Người xử lý">
        {assigneeOptions.map((opt) => (
          <label
            key={opt.value}
            className="flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer hover:bg-gray-100 text-sm text-gray-700"
          >
            <input
              type="radio"
              name="assignee"
              checked={filters.assignee === opt.value}
              onChange={() => setAssignee(opt.value)}
              className="w-3.5 h-3.5 accent-blue-600"
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </CollapsibleSection>

      {/* Source platform filter (Web / FB / Zalo) */}
      <CollapsibleSection title="Nguồn" defaultOpen>
        {(['all', 'web', 'facebook', 'zalo'] as SourceFilter[]).map((s) => {
          const labels: Record<SourceFilter, string> = {
            all: 'Tất cả',
            web: 'WEB',
            facebook: 'Facebook',
            zalo: 'ZALO',
          };
          const active = filters.source === s;
          return (
            <button
              key={s}
              onClick={() => onChange({ ...filters, source: s })}
              className={[
                'w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors text-left',
                active ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700 hover:bg-gray-100',
              ].join(' ')}
            >
              {labels[s]}
            </button>
          );
        })}
      </CollapsibleSection>

      {/* Team filter */}
      {TEAMS_ENABLED && (
      <CollapsibleSection title="Nhóm" defaultOpen={false}>
        <button
          onClick={() => onChange({ ...filters, team: null })}
          className={[
            'w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors text-left',
            filters.team === null ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700 hover:bg-gray-100',
          ].join(' ')}
        >
          Tất cả
        </button>
        <button
          onClick={() => onChange({ ...filters, team: 'unassigned' })}
          className={[
            'w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors text-left',
            filters.team === 'unassigned'
              ? 'bg-blue-50 text-blue-700 font-medium'
              : 'text-gray-700 hover:bg-gray-100',
          ].join(' ')}
        >
          Chưa gán nhóm
        </button>
        {teams.length === 0 ? (
          <div className="px-2 py-1.5 text-xs text-gray-400 italic">Chưa có nhóm</div>
        ) : (
          teams.map((t) => (
            <button
              key={t.id}
              onClick={() => onChange({ ...filters, team: t.id })}
              className={[
                'w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors text-left',
                filters.team === t.id
                  ? 'bg-blue-50 text-blue-700 font-medium'
                  : 'text-gray-700 hover:bg-gray-100',
              ].join(' ')}
            >
              <span className="truncate">{t.name}</span>
            </button>
          ))
        )}
      </CollapsibleSection>
      )}

      {/* Channels filter */}
      <CollapsibleSection title="Kênh" defaultOpen={false}>
        {channels.length === 0 ? (
          <div className="px-2 py-1.5 text-xs text-gray-400 italic">Không có kênh</div>
        ) : (
          channels.map((ch) => (
            <button
              key={ch.id}
              onClick={() => selectChannel(ch.channel_name)}
              className={[
                'w-full flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-sm transition-colors text-left',
                filters.channel === ch.channel_name
                  ? 'bg-blue-50 text-blue-700 font-medium'
                  : 'text-gray-700 hover:bg-gray-100',
              ].join(' ')}
            >
              <span className="w-2 h-2 rounded-full bg-green-400 shrink-0" />
              <span className="truncate">{ch.channel_name}</span>
            </button>
          ))
        )}
      </CollapsibleSection>

      {/* Active filter chips */}
      {(filters.label || filters.topic) && (
        <div className="px-2 py-2 border-b border-gray-200">
          <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1 px-1">Đang lọc</div>
          <div className="flex flex-wrap gap-1">
            {filters.label && (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                {filters.label}
                <button onClick={() => onChange({ ...filters, label: null })} className="hover:text-blue-900">
                  <X size={10} />
                </button>
              </span>
            )}
            {filters.topic && (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                {filters.topic}
                <button onClick={() => onChange({ ...filters, topic: null })} className="hover:text-purple-900">
                  <X size={10} />
                </button>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Customer labels */}
      <CollapsibleSection title="Nhãn khách hàng" defaultOpen={true}>
        {labels.map((lbl) => (
          <LabelFilterItem
            key={lbl.name}
            item={lbl}
            active={filters.label === lbl.name}
            onToggle={() => selectLabel(lbl.name)}
          />
        ))}
        {addingLabel ? (
          <AddItemForm placeholder="Tên nhãn..." onAdd={addLabel} onCancel={() => setAddingLabel(false)} />
        ) : (
          <button
            onClick={() => setAddingLabel(true)}
            className="flex items-center gap-1 px-2 py-1.5 text-xs text-blue-600 hover:text-blue-700 font-medium"
          >
            <Plus size={11} /> Thêm nhãn
          </button>
        )}
      </CollapsibleSection>

      {/* Conversation topics */}
      <CollapsibleSection title="Chủ đề hội thoại" defaultOpen={true}>
        {topics.map((t) => (
          <TopicFilterItem
            key={t.name}
            name={t.name}
            active={filters.topic === t.name}
            onToggle={() => selectTopic(t.name)}
          />
        ))}
        {addingTopic ? (
          <AddItemForm placeholder="Tên chủ đề..." onAdd={addTopic} onCancel={() => setAddingTopic(false)} />
        ) : (
          <button
            onClick={() => setAddingTopic(true)}
            className="flex items-center gap-1 px-2 py-1.5 text-xs text-blue-600 hover:text-blue-700 font-medium"
          >
            <Plus size={11} /> Thêm chủ đề
          </button>
        )}
      </CollapsibleSection>

      <div className="flex-1" />
    </div>
  );
}
