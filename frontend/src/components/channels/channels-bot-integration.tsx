import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, Settings, ExternalLink, Loader2, Plus, Trash2, Send, Globe, MessageSquare } from 'lucide-react';
import apiClient from '../../api/api-client';
import ChannelsBotCard, { type CozeBotResponse } from './channels-bot-card';
import ChannelsBotForm, { type BotFormData } from './channels-bot-form';

interface Platform { id: string; label: string; icon: React.ElementType; connected: boolean; }

const INITIAL_PLATFORMS: Platform[] = [
  { id: 'telegram', label: 'Telegram', icon: Send, connected: false },
  { id: 'facebook', label: 'Facebook Messenger', icon: MessageSquare, connected: false },
  { id: 'zalo', label: 'Zalo', icon: MessageSquare, connected: true },
  { id: 'line', label: 'LINE', icon: MessageSquare, connected: false },
  { id: 'widget', label: 'Website Widget', icon: Globe, connected: true },
];

export default function ChannelsBotIntegration() {
  const navigate = useNavigate();
  const [platforms, setPlatforms] = useState<Platform[]>(INITIAL_PLATFORMS);

  const [bots, setBots] = useState<CozeBotResponse[]>([]);
  const [botsLoading, setBotsLoading] = useState(true);
  const [botsError, setBotsError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingBot, setEditingBot] = useState<CozeBotResponse | null>(null);

  const [deletingBot, setDeletingBot] = useState<CozeBotResponse | null>(null);
  const [deleteInProgress, setDeleteInProgress] = useState(false);

  function fetchBots() {
    setBotsLoading(true);
    setBotsError(null);
    apiClient
      .get<CozeBotResponse[]>('/coze-bots')
      .then(({ data }) => setBots(data))
      .catch(() => setBotsError('Không tải được danh sách bot'))
      .finally(() => setBotsLoading(false));
  }

  useEffect(() => { fetchBots(); }, []);

  async function handleFormSubmit(formData: BotFormData) {
    const payload = {
      name: formData.name,
      coze_bot_id: formData.coze_bot_id,
      ...(formData.avatar_url ? { avatar_url: formData.avatar_url } : {}),
      ...(formData.personal_token ? { personal_token: formData.personal_token } : {}),
    };
    if (editingBot) {
      await apiClient.patch(`/coze-bots/${editingBot.id}`, payload);
    } else {
      await apiClient.post('/coze-bots', payload);
    }
    setShowForm(false);
    setEditingBot(null);
    fetchBots();
  }

  function openEdit(bot: CozeBotResponse) { setEditingBot(bot); setShowForm(true); }
  function closeForm() { setShowForm(false); setEditingBot(null); }

  async function handleActivate(id: string) {
    await apiClient.post(`/coze-bots/${id}/activate`);
    fetchBots();
  }

  async function handleDelete() {
    if (!deletingBot) return;
    setDeleteInProgress(true);
    try {
      await apiClient.delete(`/coze-bots/${deletingBot.id}`);
      fetchBots();
    } finally {
      setDeleteInProgress(false);
      setDeletingBot(null);
    }
  }

  function togglePlatform(id: string) {
    setPlatforms((prev) => prev.map((p) => (p.id === id ? { ...p, connected: !p.connected } : p)));
  }

  return (
    <div className="space-y-7">
      {/* Bot Management */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-700">Quản lý Bot Coze</h3>
          <button
            onClick={() => { setEditingBot(null); setShowForm(true); }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-sm shadow-blue-600/20 cursor-pointer"
          >
            <Plus size={13} /> Thêm Bot
          </button>
        </div>

        {botsLoading ? (
          <div className="flex items-center gap-2 text-xs text-slate-400 py-3">
            <Loader2 size={13} className="animate-spin" /> Đang tải danh sách bot...
          </div>
        ) : botsError ? (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            {botsError}
          </p>
        ) : bots.length === 0 ? (
          <p className="text-xs text-slate-400 py-3">Chưa có bot nào. Nhấn "Thêm Bot" để bắt đầu.</p>
        ) : (
          <div className="space-y-3">
            {bots.map((bot) => (
              <ChannelsBotCard
                key={bot.id}
                bot={bot}
                onEdit={openEdit}
                onDelete={setDeletingBot}
                onActivate={handleActivate}
              />
            ))}
          </div>
        )}

        <button
          onClick={() => navigate('/test-session')}
          className="mt-3 flex items-center gap-1.5 w-full px-4 py-2.5 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-xl hover:bg-blue-100 transition-colors cursor-pointer"
        >
          <ExternalLink size={13} /> Mở Test Session (chat trực tiếp)
        </button>
      </section>

      {/* Platform Connections */}
      <section>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Kết nối nền tảng</h3>
        <div className="space-y-2">
          {platforms.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.id}
                className="flex items-center justify-between px-4 py-3.5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center">
                    <Icon size={16} className="text-slate-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-800">{p.label}</p>
                    <div className="flex items-center gap-1 mt-0.5">
                      {p.connected
                        ? <CheckCircle size={11} className="text-emerald-500" />
                        : <XCircle size={11} className="text-slate-300" />}
                      <span className={`text-[11px] font-medium ${p.connected ? 'text-emerald-600' : 'text-slate-400'}`}>
                        {p.connected ? 'Đã kết nối' : 'Chưa kết nối'}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => togglePlatform(p.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg transition-colors hover:bg-slate-50 cursor-pointer"
                >
                  <Settings size={12} /> Cấu hình
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Add / Edit Modal */}
      {showForm && (
        <ChannelsBotForm
          isEdit={!!editingBot}
          initialData={editingBot ? {
            name: editingBot.name,
            avatar_url: editingBot.avatar_url ?? '',
            coze_bot_id: editingBot.coze_bot_id,
            personal_token: '',
          } : undefined}
          onSubmit={handleFormSubmit}
          onClose={closeForm}
        />
      )}

      {/* Delete Confirmation */}
      {deletingBot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-6 mx-4">
            <h3 className="text-sm font-semibold text-slate-800 mb-2">Xóa Bot</h3>
            <p className="text-xs text-slate-600 mb-5 leading-relaxed">
              Bạn có chắc muốn xóa bot <strong>{deletingBot.name}</strong>? Hành động này không thể hoàn tác.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setDeletingBot(null)}
                disabled={deleteInProgress}
                className="flex-1 px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
              >
                Huỷ
              </button>
              <button
                onClick={handleDelete}
                disabled={deleteInProgress}
                className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium bg-red-600 text-white rounded-xl hover:bg-red-700 disabled:opacity-40 transition-colors cursor-pointer"
              >
                {deleteInProgress && <Loader2 size={13} className="animate-spin" />}
                <Trash2 size={13} /> Xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
