// Settings developer tab: API keys + webhooks
import { useState } from 'react';
import { Plus, Copy, Trash2, Eye, EyeOff } from 'lucide-react';

interface ApiKey { id: string; name: string; key: string; createdAt: string; }
interface Webhook { id: string; url: string; events: string; createdAt: string; }

const MOCK_KEYS: ApiKey[] = [
  { id: 'k1', name: 'Production Key', key: 'sk-prod-xxxxxxxxxxxxxxxxxxxx', createdAt: '01/01/2026' },
  { id: 'k2', name: 'Development Key', key: 'sk-dev-xxxxxxxxxxxxxxxxxxxx', createdAt: '15/01/2026' },
];

const MOCK_WEBHOOKS: Webhook[] = [
  { id: 'wh1', url: 'https://api.example.com/webhook', events: 'conversation.created, message.received', createdAt: '01/02/2026' },
];

export default function SettingsDeveloperTab() {
  const [apiKeys, setApiKeys] = useState<ApiKey[]>(MOCK_KEYS);
  const [webhooks, setWebhooks] = useState<Webhook[]>(MOCK_WEBHOOKS);
  const [visibleKeys, setVisibleKeys] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState<string | null>(null);

  function toggleKeyVisibility(id: string) {
    setVisibleKeys((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function handleCopy(key: string, id: string) {
    navigator.clipboard.writeText(key).catch(() => {});
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  }

  function handleCreateKey() {
    const name = prompt('Tên API key:');
    if (!name?.trim()) return;
    const now = new Date();
    const dateStr = `${now.getDate().toString().padStart(2,'0')}/${(now.getMonth()+1).toString().padStart(2,'0')}/${now.getFullYear()}`;
    setApiKeys((prev) => [...prev, {
      id: `k${Date.now()}`,
      name: name.trim(),
      key: `sk-${Math.random().toString(36).slice(2,22)}`,
      createdAt: dateStr,
    }]);
  }

  function handleCreateWebhook() {
    const url = prompt('URL webhook:');
    if (!url?.trim()) return;
    const now = new Date();
    const dateStr = `${now.getDate().toString().padStart(2,'0')}/${(now.getMonth()+1).toString().padStart(2,'0')}/${now.getFullYear()}`;
    setWebhooks((prev) => [...prev, { id: `wh${Date.now()}`, url: url.trim(), events: 'Tất cả sự kiện', createdAt: dateStr }]);
  }

  function maskKey(key: string) {
    return key.slice(0, 8) + '•'.repeat(16);
  }

  return (
    <div className="space-y-8">
      <h2 className="text-base font-bold text-gray-900">Nhà phát triển</h2>

      {/* API Keys */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-gray-600">API Keys</p>
          <button
            onClick={handleCreateKey}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus size={14} />
            Tạo API Key
          </button>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tên</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Key</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Ngày tạo</th>
                <th className="px-4 py-3 w-20"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {apiKeys.map((k) => (
                <tr key={k.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium text-gray-800">{k.name}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs font-mono">
                    {visibleKeys.has(k.id) ? k.key : maskKey(k.key)}
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{k.createdAt}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => toggleKeyVisibility(k.id)} className="text-gray-400 hover:text-gray-600 transition-colors">
                        {visibleKeys.has(k.id) ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                      <button onClick={() => handleCopy(k.key, k.id)} className="text-gray-400 hover:text-blue-600 transition-colors" title={copied === k.id ? 'Đã sao chép!' : 'Sao chép'}>
                        <Copy size={13} />
                      </button>
                      <button onClick={() => setApiKeys((prev) => prev.filter((x) => x.id !== k.id))} className="text-gray-400 hover:text-red-500 transition-colors">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Webhooks */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-gray-600">Webhooks</p>
          <button
            onClick={handleCreateWebhook}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus size={14} />
            Tạo webhook
          </button>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">URL</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Sự kiện</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Ngày tạo</th>
                <th className="px-4 py-3 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {webhooks.map((wh) => (
                <tr key={wh.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 text-blue-600 text-xs font-mono">{wh.url}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{wh.events}</td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{wh.createdAt}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => setWebhooks((prev) => prev.filter((x) => x.id !== wh.id))} className="text-gray-400 hover:text-red-500 transition-colors">
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
