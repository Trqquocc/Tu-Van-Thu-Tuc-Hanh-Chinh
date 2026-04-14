import { useState } from 'react';
import { CheckCircle, XCircle, Loader2, Zap, Pencil, Trash2, Send } from 'lucide-react';
import apiClient from '../../api/api-client';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface CozeBotResponse {
  id: string;
  name: string;
  avatar_url: string | null;
  coze_bot_id: string;
  pat_masked: string;
  is_active: boolean;
  created_at: string;
}

interface BotTestResult {
  success: boolean;
  response: string;
  latency_ms: number;
}

interface Props {
  bot: CozeBotResponse;
  onEdit: (bot: CozeBotResponse) => void;
  onDelete: (bot: CozeBotResponse) => void;
  onActivate: (id: string) => Promise<void>;
}

// Bot card component — avatar, name, ID, PAT, action buttons, and inline test panel
export default function ChannelsBotCard({ bot, onEdit, onDelete, onActivate }: Props) {
  const [testMsg, setTestMsg] = useState('');
  const [testResult, setTestResult] = useState<BotTestResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [activating, setActivating] = useState(false);

  // Avatar: image or first letter of name as fallback
  const avatarEl = bot.avatar_url ? (
    <img src={bot.avatar_url} alt={bot.name} className="w-8 h-8 rounded-full object-cover" />
  ) : (
    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold uppercase">
      {bot.name.charAt(0)}
    </div>
  );

  async function handleTest() {
    if (!testMsg.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      const { data } = await apiClient.post<BotTestResult>(`/coze-bots/${bot.id}/test`, {
        message: testMsg.trim(),
      });
      setTestResult(data);
    } catch {
      setTestResult({ success: false, response: 'Lỗi kết nối server', latency_ms: 0 });
    } finally {
      setTesting(false);
    }
  }

  async function handleActivate() {
    setActivating(true);
    try {
      await onActivate(bot.id);
    } finally {
      setActivating(false);
    }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
      {/* Header: avatar + name + active badge + IDs */}
      <div className="flex items-start gap-3">
        {avatarEl}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-gray-800 truncate">{bot.name}</span>
            {bot.is_active && (
              <span className="bg-green-100 text-green-700 text-xs rounded-full px-2 py-0.5 shrink-0">
                ● Active
              </span>
            )}
          </div>
          <p className="text-[10px] text-gray-400 font-mono mt-0.5 truncate">
            ID: {bot.coze_bot_id} · PAT: {bot.pat_masked}
          </p>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-2">
        {!bot.is_active && (
          <button
            onClick={handleActivate}
            disabled={activating}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-green-50 text-green-700 border border-green-200 rounded-lg hover:bg-green-100 disabled:opacity-40 transition-colors"
          >
            {activating ? <Loader2 size={11} className="animate-spin" /> : <Zap size={11} />}
            Kích hoạt
          </button>
        )}
        <button
          onClick={() => onEdit(bot)}
          className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <Pencil size={11} /> Sửa
        </button>
        <button
          onClick={() => onDelete(bot)}
          className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
        >
          <Trash2 size={11} /> Xóa
        </button>
      </div>

      {/* Inline test panel */}
      <div className="flex gap-2">
        <input
          type="text"
          value={testMsg}
          onChange={(e) => setTestMsg(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !testing && handleTest()}
          placeholder="Tin nhắn thử nghiệm..."
          className="flex-1 px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
        />
        <button
          onClick={handleTest}
          disabled={!testMsg.trim() || testing}
          className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {testing ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}
          Test
        </button>
      </div>

      {/* Test result */}
      {testResult && (
        <div
          className={`px-3 py-2 rounded-lg border text-xs space-y-0.5 ${
            testResult.success ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
          }`}
        >
          <div className="flex items-center gap-1 font-medium">
            {testResult.success
              ? <CheckCircle size={11} className="text-green-500" />
              : <XCircle size={11} className="text-red-400" />}
            <span className={testResult.success ? 'text-green-700' : 'text-red-600'}>
              {testResult.success ? `Thành công · ${testResult.latency_ms}ms` : 'Thất bại'}
            </span>
          </div>
          <p className={testResult.success ? 'text-green-800' : 'text-red-700'}>
            {testResult.response}
          </p>
        </div>
      )}
    </div>
  );
}
