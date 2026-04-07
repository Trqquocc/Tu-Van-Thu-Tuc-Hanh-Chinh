import { useState } from 'react';
import { Monitor, Smartphone, Send, X, Minus, MessageSquare } from 'lucide-react';
import { WidgetConfig } from '../../types';

interface Props {
  config: WidgetConfig;
}

export default function ChannelsWidgetPreview({ config }: Props) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [language, setLanguage] = useState('vi');
  const [open, setOpen] = useState(true);

  const isRight = config.widget_position !== 'bottom-left';
  const themeColor = config.theme_color || '#2563EB';

  const suggestions = config.suggested_questions.filter(Boolean).slice(0, 3);

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between mb-4 shrink-0">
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
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500 bg-white"
        >
          <option value="vi">VN</option>
          <option value="en">EN</option>
        </select>
      </div>

      {/* Preview frame */}
      <div
        className={`relative flex-1 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 transition-all ${device === 'mobile' ? 'max-w-[320px] mx-auto w-full' : 'w-full'}`}
        style={{ minHeight: '480px' }}
      >
        {/* Simulated website background */}
        <div className="absolute inset-0 p-4 opacity-30 pointer-events-none select-none">
          <div className="h-4 bg-slate-400 rounded w-3/4 mb-3" />
          <div className="h-3 bg-slate-300 rounded w-full mb-2" />
          <div className="h-3 bg-slate-300 rounded w-5/6 mb-2" />
          <div className="h-3 bg-slate-300 rounded w-4/6 mb-4" />
          <div className="h-20 bg-slate-300 rounded-lg mb-3" />
          <div className="h-3 bg-slate-300 rounded w-full mb-2" />
          <div className="h-3 bg-slate-300 rounded w-3/4" />
        </div>

        {/* Widget chat window */}
        {open && (
          <div
            className={`absolute bottom-16 ${isRight ? 'right-3' : 'left-3'} ${device === 'mobile' ? 'w-[260px]' : 'w-[300px]'} bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col`}
            style={{ maxHeight: '360px' }}
          >
            {/* Header */}
            <div
              className="px-4 py-3 flex items-center justify-between shrink-0"
              style={{ backgroundColor: themeColor }}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white text-sm font-bold shrink-0">
                  {(config.header_title || 'C').charAt(0)}
                </div>
                <div className="min-w-0">
                  <p className="text-white text-xs font-semibold truncate">
                    {config.header_title || 'Tư vấn TTHC'}
                  </p>
                  <p className="text-white/70 text-[10px] truncate">
                    {config.header_subtitle || 'Hỗ trợ 24/7'}
                  </p>
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <button className="text-white/70 hover:text-white p-0.5 cursor-pointer" onClick={() => setOpen(false)}>
                  <Minus size={13} />
                </button>
                <button className="text-white/70 hover:text-white p-0.5 cursor-pointer" onClick={() => setOpen(false)}>
                  <X size={13} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-slate-50">
              <div className="flex gap-2 items-start">
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0"
                  style={{ backgroundColor: themeColor }}
                >
                  {(config.header_title || 'C').charAt(0)}
                </div>
                <div className="bg-white rounded-xl rounded-tl-sm px-3 py-2 shadow-sm max-w-[80%]">
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {config.welcome_message || 'Xin chào! Tôi có thể giúp gì cho bạn?'}
                  </p>
                </div>
              </div>

              {/* Suggestions */}
              {suggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pl-8">
                  {suggestions.map((s, i) => (
                    <button
                      key={i}
                      className="text-[10px] px-2.5 py-1 rounded-full border transition-colors hover:bg-opacity-10 cursor-pointer"
                      style={{ borderColor: themeColor, color: themeColor }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Input */}
            <div className="shrink-0 border-t border-slate-100 px-3 py-2 bg-white">
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  placeholder={language === 'vi' ? 'Nhập tin nhắn...' : 'Type a message...'}
                  className="flex-1 text-xs text-slate-400 bg-transparent outline-none placeholder:text-slate-300"
                />
                <button
                  className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                  style={{ backgroundColor: themeColor }}
                >
                  <Send size={10} className="text-white" />
                </button>
              </div>
            </div>

            {/* Branding */}
            <div className="shrink-0 text-center py-1.5 bg-white border-t border-slate-50">
              <p className="text-[9px] text-slate-300">Powered by TTHC</p>
            </div>
          </div>
        )}

        {/* FAB button */}
        <div className={`absolute bottom-3 ${isRight ? 'right-3' : 'left-3'}`}>
          <button
            onClick={() => setOpen(!open)}
            className="w-11 h-11 rounded-full shadow-lg flex items-center justify-center text-white text-lg transition-transform hover:scale-105 cursor-pointer"
            style={{ backgroundColor: themeColor }}
          >
            {open ? <X size={18} /> : <MessageSquare size={18} />}
          </button>
        </div>

        {/* Position label */}
        <div className="absolute top-3 left-3 bg-white/80 backdrop-blur-sm rounded-lg px-2.5 py-1">
          <p className="text-[10px] text-slate-500 font-medium">
            {isRight ? '→ Phải' : '← Trái'} · {device === 'desktop' ? 'Desktop' : 'Mobile'}
          </p>
        </div>
      </div>
    </div>
  );
}
