import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ExternalLink, Plus, MessageSquare, Radio, ChevronDown, ChevronRight, X } from 'lucide-react';
import apiClient from '../api/api-client';
import { WidgetConfig } from '../types';
import { DEFAULT_APP_NAME } from '../lib/branding';
import { useBrandName } from '../hooks/use-current-org';
import ChannelsAppearanceTab from '../components/channels/channels-appearance-tab';
import ChannelsBehaviorTab from '../components/channels/channels-behavior-tab';
import ChannelsLeadFormTab from '../components/channels/channels-lead-form-tab';
import ChannelsOfflineMessageTab from '../components/channels/channels-offline-message-tab';
import ChannelsLanguageTab from '../components/channels/channels-language-tab';
import ChannelsNotificationTab from '../components/channels/channels-notification-tab';
import ChannelsInstallationTab from '../components/channels/channels-installation-tab';
import ChannelsDangerZoneTab from '../components/channels/channels-danger-zone-tab';
import ChannelsWidgetLivePreview from '../components/channels/channels-widget-live-preview';
import ChannelsBotIntegration from '../components/channels/channels-bot-integration';
import ChannelsPlatformIntegrations from '../components/channels/channels-platform-integrations';
import ChannelsCollapsibleSection from '../components/channels/channels-collapsible-section';

const DEFAULT_CONFIG: WidgetConfig = {
  welcome_message: 'Xin chào! Tôi có thể giúp gì cho bạn?',
  suggested_questions: ['Hỏi về thủ tục', 'Tra cứu hồ sơ', 'Liên hệ hỗ trợ'],
  header_title: DEFAULT_APP_NAME,
  header_subtitle: 'Hỗ trợ 24/7',
  theme_color: '#2563EB',
  widget_position: 'bottom-right',
};

const SECTIONS = [
  { id: 'section-giao-dien',      label: 'Giao diện' },
  { id: 'section-hanh-vi',        label: 'Hành vi' },
  { id: 'section-thu-thap',       label: 'Thu thập KH' },
  { id: 'section-tin-nhan',       label: 'Ngoài giờ' },
  { id: 'section-ngon-ngu',       label: 'Ngôn ngữ' },
  { id: 'section-thong-bao',      label: 'Thông báo' },
  { id: 'section-cai-dat-ma',     label: 'Cài đặt mã' },
  { id: 'section-tich-hop-bot',   label: 'Tích hợp Bot' },
  { id: 'section-vung-nguy-hiem', label: 'Vùng nguy hiểm' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

export default function ChannelsPage() {
  const brandName = useBrandName();
  const [channels, setChannels] = useState<WidgetConfig[]>([]);
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [creatingChannel, setCreatingChannel] = useState(false);

  const [config, setConfig] = useState<WidgetConfig>(DEFAULT_CONFIG);
  const [originalConfig, setOriginalConfig] = useState<WidgetConfig>(DEFAULT_CONFIG);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [activeSection, setActiveSection] = useState<SectionId>(SECTIONS[0].id);

  // Per-channel expanded state for inline TOC dropdown
  const [expandedChannelId, setExpandedChannelId] = useState<string | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const newChannelInputRef = useRef<HTMLInputElement>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Widget test page served by backend at /demo/widget-test
  const buildTestUrl = useCallback(
    (extra?: Record<string, string>) => {
      const params = new URLSearchParams();
      if (selectedChannelId) params.set('channel_id', selectedChannelId);
      if (extra) Object.entries(extra).forEach(([k, v]) => params.set(k, v));
      const { hostname, port, protocol, origin } = window.location;
      // In dev (Vite port != 8000), backend serves /demo on :8000 of same host
      const devHosts = new Set(['localhost', '127.0.0.1', '0.0.0.0']);
      const base = devHosts.has(hostname) && port && port !== '8000'
        ? `${protocol}//${hostname}:8000`
        : origin;
      return `${base}/demo/widget-test?${params.toString()}`;
    },
    [selectedChannelId],
  );

  useEffect(() => { loadChannels(); }, []);

  async function loadChannels() {
    setLoadingChannels(true);
    try {
      const res = await apiClient.get<WidgetConfig[]>('/widget-config/list');
      setChannels(res.data);
      const target = res.data.length > 0 ? res.data[0] : null;
      if (target && !selectedChannelId) {
        selectChannel(target);
      }
    } catch {
      try {
        const res = await apiClient.get<WidgetConfig>('/widget-config');
        const fallback = { ...res.data, id: 'default', channel_name: 'Mặc định' };
        setChannels([fallback]);
        selectChannel(fallback);
      } catch {
        setChannels([]);
      }
    } finally {
      setLoadingChannels(false);
    }
  }

  const isDirty = useMemo(
    () => JSON.stringify(config) !== JSON.stringify(originalConfig),
    [config, originalConfig],
  );

  function selectChannel(channel: WidgetConfig) {
    setSelectedChannelId(channel.id ?? null);
    setExpandedChannelId(channel.id ?? null);
    setConfig(channel);
    setOriginalConfig(channel);
  }

  // Auto-focus new channel name input
  useEffect(() => {
    if (showCreateDialog) {
      setTimeout(() => newChannelInputRef.current?.focus(), 50);
    }
  }, [showCreateDialog]);

  // IntersectionObserver for settings TOC
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const sectionEls: Element[] = SECTIONS.map(({ id }) =>
      container.querySelector(`#${id}`)
    ).filter(Boolean) as Element[];

    if (sectionEls.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id as SectionId);
        }
      },
      { root: container, rootMargin: '-10% 0px -40% 0px', threshold: 0 }
    );

    sectionEls.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [selectedChannelId]);

  const scrollToSection = useCallback((id: SectionId) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const el = container.querySelector(`#${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  function handleChange(partial: Partial<WidgetConfig>) {
    setConfig((prev) => ({ ...prev, ...partial }));
  }

  async function handleSave() {
    if (!selectedChannelId) return;
    setSaving(true);
    try {
      const res = await apiClient.put<WidgetConfig>(`/widget-config/${selectedChannelId}`, config);
      showToast('success', 'Đã lưu cấu hình thành công!');
      setChannels((prev) =>
        prev.map((ch) => (ch.id === selectedChannelId ? res.data : ch))
      );
      setConfig(res.data);
      setOriginalConfig(res.data);
    } catch {
      showToast('error', 'Không thể lưu cấu hình. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setConfig(originalConfig);
  }

  function openCreateDialog() {
    setNewChannelName('');
    setShowCreateDialog(true);
  }

  async function handleCreateChannel() {
    const name = newChannelName.trim();
    if (!name) return;
    setCreatingChannel(true);
    try {
      const res = await apiClient.post<WidgetConfig>('/widget-config/create', {
        channel_name: name,
        // Use current org name as the default widget header_title so new
        // channels are pre-branded for the org. Existing widget configs keep
        // their stored value (this only applies on creation).
        header_title: brandName,
      });
      setChannels((prev) => [res.data, ...prev]);
      selectChannel(res.data);
      setShowCreateDialog(false);
      showToast('success', 'Đã tạo kênh mới!');
    } catch {
      showToast('error', 'Không thể tạo kênh. Vui lòng thử lại.');
    } finally {
      setCreatingChannel(false);
    }
  }

  async function handleDeleteChannel() {
    if (!selectedChannelId) return;
    try {
      await apiClient.delete(`/widget-config/${selectedChannelId}`);
      const remaining = channels.filter((ch) => ch.id !== selectedChannelId);
      setChannels(remaining);
      if (remaining.length > 0) {
        selectChannel(remaining[0]);
      } else {
        setSelectedChannelId(null);
        setConfig(DEFAULT_CONFIG);
      }
      showToast('success', 'Đã xóa kênh thành công!');
    } catch {
      showToast('error', 'Không thể xóa kênh. Vui lòng thử lại.');
    }
  }

  function showToast(type: 'success' | 'error', msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  }

  return (
    <div className="flex h-full overflow-hidden bg-surface">
      {/* Sidebar — list of channels, each expandable into TOC */}
      <nav className="w-60 shrink-0 bg-white border-r border-border flex flex-col">
        <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Radio size={14} className="text-blue-600" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted select-none">
              Kênh chat
            </span>
          </div>
          <button
            onClick={openCreateDialog}
            disabled={creatingChannel}
            title="Thêm kênh mới"
            className="p-1 text-blue-600 hover:bg-blue-50 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Plus size={14} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-2 px-2">
          {loadingChannels ? (
            <p className="px-3 py-2 text-sm text-slate-400">Đang tải...</p>
          ) : channels.length === 0 ? (
            <p className="px-3 py-2 text-sm text-slate-400">Chưa có kênh</p>
          ) : (
            <ul className="space-y-1">
              {channels.map((ch) => {
                const isSelected = ch.id === selectedChannelId;
                const isExpanded = ch.id === expandedChannelId;
                return (
                  <li key={ch.id}>
                    <button
                      onClick={() => {
                        if (isSelected) {
                          setExpandedChannelId(isExpanded ? null : (ch.id ?? null));
                        } else {
                          selectChannel(ch);
                        }
                      }}
                      className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-blue-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: ch.theme_color || '#2563EB' }}
                      >
                        <MessageSquare size={13} className="text-white" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm truncate ${isSelected ? 'font-semibold text-blue-700' : 'text-slate-700'}`}>
                          {ch.channel_name || 'Chưa đặt tên'}
                        </p>
                        <p className={`text-[11px] ${ch.is_active ? 'text-emerald-500' : 'text-slate-400'}`}>
                          {ch.is_active ? '● Hoạt động' : '○ Tắt'}
                        </p>
                      </div>
                      {isExpanded ? (
                        <ChevronDown size={14} className="shrink-0 text-slate-400" />
                      ) : (
                        <ChevronRight size={14} className="shrink-0 text-slate-400" />
                      )}
                    </button>

                    {/* Inline TOC dropdown (functions inside channel) */}
                    {isExpanded && isSelected && (
                      <ul className="mt-1 mb-2 ml-4 pl-3 border-l border-slate-200 space-y-0.5">
                        {SECTIONS.map(({ id, label }) => {
                          const isActive = activeSection === id;
                          return (
                            <li key={id}>
                              <button
                                onClick={() => scrollToSection(id)}
                                className={`w-full text-left px-2.5 py-1.5 rounded-md text-[13px] transition-all cursor-pointer ${
                                  isActive
                                    ? 'bg-blue-50 text-blue-700 font-semibold'
                                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                                }`}
                              >
                                {label}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </nav>

      {/* Centre — scrollable sections */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto">
        {!selectedChannelId ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 text-sm gap-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center">
              <Radio size={28} className="text-slate-300" />
            </div>
            <p className="text-slate-500">Chọn một kênh để chỉnh sửa cài đặt</p>
            <button
              onClick={openCreateDialog}
              disabled={creatingChannel}
              className="mt-1 flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 shadow-sm shadow-blue-600/20 cursor-pointer"
            >
              <Plus size={15} />
              Tạo kênh mới
            </button>
          </div>
        ) : (
          <div className="p-6 max-w-2xl">
            {/* Channel name + toolbar */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm"
                  style={{ backgroundColor: config.theme_color || '#2563EB' }}
                >
                  <MessageSquare size={18} className="text-white" />
                </div>
                <div>
                  <input
                    type="text"
                    value={config.channel_name || ''}
                    onChange={(e) => handleChange({ channel_name: e.target.value })}
                    className="text-lg font-bold text-slate-800 bg-transparent border-b-2 border-transparent hover:border-slate-300 focus:border-blue-500 focus:outline-none px-1 py-0.5 transition-colors"
                    placeholder="Tên kênh"
                  />
                  <div className="flex items-center gap-3 mt-1 px-1">
                    <button
                      type="button"
                      onClick={() => window.open(buildTestUrl(), '_blank')}
                      title={buildTestUrl()}
                      className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors cursor-pointer"
                    >
                      <ExternalLink size={12} />
                      Mở trang test
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {saving && (
                  <span className="text-xs text-blue-500 animate-pulse">Đang lưu...</span>
                )}
                {isDirty && (
                  <>
                    <button
                      onClick={handleCancel}
                      className="px-4 py-2 bg-white text-slate-600 text-sm font-medium rounded-xl border border-border hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className="px-5 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm shadow-blue-600/20 cursor-pointer"
                    >
                      Lưu tất cả
                    </button>
                  </>
                )}
              </div>
            </div>

            <ChannelsCollapsibleSection
              id="section-giao-dien"
              title="Giao diện"
              headerExtra={
                <button
                  type="button"
                  onClick={() => window.open(buildTestUrl(), '_blank')}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium transition-colors cursor-pointer"
                >
                  <ExternalLink size={11} />
                  Test
                </button>
              }
            >
              <ChannelsAppearanceTab config={config} onChange={handleChange} />
            </ChannelsCollapsibleSection>

            <ChannelsCollapsibleSection
              id="section-hanh-vi"
              title="Hành vi"
              headerExtra={
                <button
                  type="button"
                  onClick={() => window.open(buildTestUrl(), '_blank')}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium transition-colors cursor-pointer"
                >
                  <ExternalLink size={11} />
                  Test
                </button>
              }
            >
              <ChannelsBehaviorTab config={config} onChange={handleChange} />
            </ChannelsCollapsibleSection>

            <ChannelsCollapsibleSection
              id="section-thu-thap"
              title="Thu thập khách hàng"
              headerExtra={
                <button
                  type="button"
                  onClick={() => window.open(buildTestUrl({ section: 'lead-form' }), '_blank')}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium transition-colors cursor-pointer"
                >
                  <ExternalLink size={11} />
                  Test chat với form này
                </button>
              }
            >
              <ChannelsLeadFormTab config={config} onChange={handleChange} />
            </ChannelsCollapsibleSection>

            <ChannelsCollapsibleSection
              id="section-tin-nhan"
              title="Tin nhắn ngoài giờ"
              headerExtra={
                <button
                  type="button"
                  onClick={() => window.open(buildTestUrl(), '_blank')}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium transition-colors cursor-pointer"
                >
                  <ExternalLink size={11} />
                  Test
                </button>
              }
            >
              <ChannelsOfflineMessageTab />
            </ChannelsCollapsibleSection>

            <ChannelsCollapsibleSection id="section-ngon-ngu" title="Ngôn ngữ">
              <ChannelsLanguageTab />
            </ChannelsCollapsibleSection>

            <ChannelsCollapsibleSection id="section-thong-bao" title="Thông báo">
              <ChannelsNotificationTab />
            </ChannelsCollapsibleSection>

            <ChannelsCollapsibleSection id="section-cai-dat-ma" title="Cài đặt mã">
              <ChannelsInstallationTab />
            </ChannelsCollapsibleSection>

            <ChannelsCollapsibleSection id="section-tich-hop-bot" title="Tích hợp Bot">
              <ChannelsBotIntegration />
            </ChannelsCollapsibleSection>

            <ChannelsCollapsibleSection id="section-nen-tang" title="Nền tảng nhúng (FB / Zalo)">
              {selectedChannelId && <ChannelsPlatformIntegrations channelId={selectedChannelId} />}
            </ChannelsCollapsibleSection>

            <ChannelsCollapsibleSection id="section-vung-nguy-hiem" title="Vùng nguy hiểm" danger>
              <ChannelsDangerZoneTab onDelete={handleDeleteChannel} />
            </ChannelsCollapsibleSection>
          </div>
        )}
      </div>

      {/* Right — live preview (iframe nhúng widget thật, tin nhắn lưu vào inbox) */}
      {selectedChannelId && (
        <div className="w-96 shrink-0 bg-slate-50 border-l border-border p-5 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between mb-4 shrink-0">
            <h3 className="text-sm font-semibold text-slate-700">Xem trước & Test</h3>
            {saving && <span className="text-xs text-blue-500 animate-pulse">Đang lưu...</span>}
          </div>
          <div className="flex-1 overflow-hidden">
            <ChannelsWidgetLivePreview channelId={selectedChannelId} />
          </div>
        </div>
      )}

      {/* Create channel dialog */}
      {showCreateDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-800">Tạo kênh mới</h3>
              <button
                onClick={() => setShowCreateDialog(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Tên kênh
            </label>
            <input
              ref={newChannelInputRef}
              type="text"
              value={newChannelName}
              onChange={(e) => setNewChannelName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateChannel();
                if (e.key === 'Escape') setShowCreateDialog(false);
              }}
              placeholder="VD: Website chính thức"
              className="w-full px-3 py-2.5 border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <div className="flex justify-end gap-2 mt-5">
              <button
                onClick={() => setShowCreateDialog(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-border rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={handleCreateChannel}
                disabled={creatingChannel || !newChannelName.trim()}
                className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm shadow-blue-600/20 cursor-pointer"
              >
                {creatingChannel ? 'Đang tạo...' : 'Tạo kênh'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-medium transition-all ${
            toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
