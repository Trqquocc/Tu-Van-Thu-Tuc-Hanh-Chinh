import { useState, useMemo } from 'react';
import { Monitor, Smartphone, ExternalLink, RotateCcw } from 'lucide-react';

interface Props {
  channelId: string;
}

/**
 * Live widget preview that embeds the real widget via iframe.
 * Messages sent here are saved to the database and appear in the agent inbox.
 */
export default function ChannelsWidgetLivePreview({ channelId }: Props) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  // Increment key to force iframe reload (reset chat session)
  const [reloadKey, setReloadKey] = useState(0);

  const widgetBase =
    (import.meta as any).env?.VITE_WIDGET_TEST_URL ||
    (window.location.hostname === 'localhost'
      ? 'http://localhost:5174'
      : `${window.location.origin}/widget`);

  const widgetUrl = useMemo(
    () => `${widgetBase}/?channel_id=${channelId}&_k=${reloadKey}`,
    [widgetBase, channelId, reloadKey],
  );

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between mb-3 shrink-0">
        <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
          <button
            onClick={() => setDevice('desktop')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer ${device === 'desktop' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Monitor size={13} /> Desktop
          </button>
          <button
            onClick={() => setDevice('mobile')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer ${device === 'mobile' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Smartphone size={13} /> Mobile
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            title="Tải lại widget (phiên mới)"
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw size={13} />
          </button>
          <button
            onClick={() => window.open(widgetUrl, '_blank')}
            title="Mở trong tab mới"
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <ExternalLink size={13} />
          </button>
        </div>
      </div>

      {/* Info banner */}
      <div className="mb-3 px-3 py-2 bg-blue-50 border border-blue-100 rounded-lg shrink-0">
        <p className="text-[11px] text-blue-600 leading-relaxed">
          Tin nhắn gửi từ đây sẽ được lưu vào <strong>Hộp thư đến</strong> như khách hàng thật.
        </p>
      </div>

      {/* Iframe container */}
      <div
        className={`relative flex-1 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 transition-all ${device === 'mobile' ? 'max-w-[320px] mx-auto w-full' : 'w-full'}`}
        style={{ minHeight: '480px' }}
      >
        <iframe
          key={reloadKey}
          src={widgetUrl}
          title="Widget Live Preview"
          className="w-full h-full border-0"
          allow="clipboard-write"
        />
      </div>
    </div>
  );
}
