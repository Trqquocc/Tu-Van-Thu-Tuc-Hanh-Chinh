import { useEffect, useState } from 'react';
import { MessageCircle, Shield, Clock, Bot } from 'lucide-react';
import apiClient from '../api/api-client';
import type { WidgetConfig } from '../types';

/**
 * Fullscreen landing-style demo page showcasing the chat widget.
 * Opens in a new tab from the Channels page.
 * Embeds the widget dev server in an iframe for live interaction.
 * Accepts ?channel_id={id} to pre-select a specific channel config.
 */
export default function WidgetDemoPage() {
  const params = new URLSearchParams(window.location.search);
  const channelId = params.get('channel_id');

  const [channelName, setChannelName] = useState<string | null>(null);

  // In dev: widget runs on port 5174. In prod: nginx serves at /widget/ path.
  const widgetBase = window.location.hostname === 'localhost'
    ? 'http://localhost:5174'
    : `${window.location.origin}/widget`;
  const widgetUrl = channelId ? `${widgetBase}?channel_id=${channelId}` : widgetBase;

  useEffect(() => {
    if (!channelId) return;
    apiClient
      .get<WidgetConfig>(`/widget-config/${channelId}`)
      .then((res) => {
        setChannelName(res.data.channel_name ?? null);
      })
      .catch(() => {
        // Non-fatal — channel name is decorative only
      });
  }, [channelId]);

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 overflow-y-auto">
      {/* Hero section */}
      <div className="flex-1 flex flex-col items-center px-6 py-12">
        <div className="text-center max-w-2xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full mb-4">
            <Bot size={14} />
            Trợ lý AI 24/7
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-3">
            Tư vấn Thủ tục Hành chính
          </h1>
          {channelName && (
            <p className="text-sm text-blue-600 font-medium mb-2">
              Kênh: {channelName}
            </p>
          )}
          <p className="text-gray-500 text-base leading-relaxed">
            Hệ thống chat trực tuyến hỗ trợ công dân tra cứu và tư vấn thủ tục hành chính
            TP. Đà Nẵng. Tích hợp AI giúp phản hồi nhanh chóng, chính xác.
          </p>
        </div>

        {/* Feature cards */}
        <div className="grid grid-cols-3 gap-4 max-w-xl mb-10">
          <div className="flex flex-col items-center gap-2 p-4 bg-white rounded-xl shadow-sm border border-gray-100">
            <MessageCircle size={20} className="text-blue-500" />
            <span className="text-xs font-medium text-gray-700 text-center">Chat trực tiếp</span>
          </div>
          <div className="flex flex-col items-center gap-2 p-4 bg-white rounded-xl shadow-sm border border-gray-100">
            <Clock size={20} className="text-blue-500" />
            <span className="text-xs font-medium text-gray-700 text-center">Hỗ trợ 24/7</span>
          </div>
          <div className="flex flex-col items-center gap-2 p-4 bg-white rounded-xl shadow-sm border border-gray-100">
            <Shield size={20} className="text-blue-500" />
            <span className="text-xs font-medium text-gray-700 text-center">Bảo mật thông tin</span>
          </div>
        </div>

        {/* Widget iframe preview */}
        <div className="relative w-[420px] h-[620px] rounded-2xl overflow-hidden shadow-2xl border border-gray-200 bg-white">
          <iframe
            src={widgetUrl}
            title="Widget Demo"
            className="w-full h-full border-0"
            allow="clipboard-write"
          />
        </div>

        <p className="mt-4 text-xs text-gray-400">
          Đây là bản xem trước widget chat — tương tác trực tiếp để trải nghiệm.
        </p>
      </div>
    </div>
  );
}
