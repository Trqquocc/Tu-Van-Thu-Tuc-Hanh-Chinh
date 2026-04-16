import { useState, useMemo, useEffect } from 'react';
import { Monitor, Smartphone, ExternalLink, RotateCcw, AlertCircle, Loader2 } from 'lucide-react';

interface Props {
  channelId: string;
}

// Dev host detection — Vite usually serves on 5173/5174, backend on 8000
const DEV_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0']);

function resolveBackendBase(): string {
  const { hostname, port, protocol, origin } = window.location;
  // In dev (Vite port != 8000), point iframe to backend on :8000 of same host
  if (DEV_HOSTS.has(hostname) && port && port !== '8000') {
    return `${protocol}//${hostname}:8000`;
  }
  return origin;
}

/**
 * Live widget preview that embeds the real widget via iframe.
 * Messages sent here are saved to the database and appear in the agent inbox.
 */
export default function ChannelsWidgetLivePreview({ channelId }: Props) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  // Increment key to force iframe reload (reset chat session)
  const [reloadKey, setReloadKey] = useState(0);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');

  const widgetUrl = useMemo(() => {
    return `${resolveBackendBase()}/demo/widget-test?channel_id=${channelId}&_k=${reloadKey}`;
  }, [channelId, reloadKey]);

  // Reset load state whenever URL changes (channel switch or manual reload)
  useEffect(() => {
    setLoadState('loading');
    // Safety net: if onLoad never fires (blocked/network), show error after 8s
    const t = setTimeout(() => {
      setLoadState((s) => (s === 'loading' ? 'error' : s));
    }, 8000);
    return () => clearTimeout(t);
  }, [widgetUrl]);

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
        className={`relative flex-1 min-h-[360px] bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 transition-all ${device === 'mobile' ? 'max-w-[320px] mx-auto w-full' : 'w-full'}`}
      >
        <iframe
          key={reloadKey}
          src={widgetUrl}
          title="Widget Live Preview"
          className="w-full h-full border-0 bg-white"
          allow="clipboard-write"
          onLoad={() => setLoadState('ready')}
          onError={() => setLoadState('error')}
        />

        {loadState === 'loading' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-50/80 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 size={14} className="animate-spin" /> Đang tải widget...
            </div>
          </div>
        )}

        {loadState === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white p-6 text-center">
            <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
              <AlertCircle size={18} className="text-red-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800 mb-1">Không tải được widget</p>
              <p className="text-[11px] text-slate-500 leading-relaxed max-w-[240px]">
                Kiểm tra backend đang chạy tại <code className="text-slate-700">{new URL(widgetUrl).origin}</code>
              </p>
            </div>
            <button
              onClick={() => setReloadKey((k) => k + 1)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer"
            >
              <RotateCcw size={12} /> Thử lại
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
