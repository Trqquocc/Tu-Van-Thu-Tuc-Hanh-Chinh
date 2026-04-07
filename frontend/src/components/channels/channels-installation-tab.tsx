import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

const PLATFORMS = [
  { id: 'manual', label: 'Manual' },
  { id: 'shopify', label: 'Shopify' },
  { id: 'woocommerce', label: 'WooCommerce' },
  { id: 'wordpress', label: 'WordPress' },
  { id: 'wix', label: 'Wix' },
  { id: 'squarespace', label: 'Squarespace' },
  { id: 'webflow', label: 'Webflow' },
  { id: 'webnode', label: 'Webnode' },
];

const CODE_SNIPPETS: Record<string, string> = {
  manual: `<!-- TTHC Widget -->
<script>
  window.ChatWidget = {
    botId: "YOUR_BOT_ID",
    themeColor: "#2563EB"
  };
</script>
<script src="https://cdn.tthc.vn/widget.js" async></script>`,
  shopify: `{%- comment -%} TTHC Widget {%- endcomment -%}
<script>
  window.ChatWidget = { botId: "YOUR_BOT_ID" };
</script>
<script src="https://cdn.tthc.vn/widget.js" async></script>`,
  woocommerce: `// Thêm vào functions.php
function add_tthc_widget() { ?>
  <script>window.ChatWidget={botId:"YOUR_BOT_ID"};</script>
  <script src="https://cdn.tthc.vn/widget.js" async></script>
<?php }
add_action('wp_footer','add_tthc_widget');`,
  wordpress: `// Thêm vào functions.php
function add_tthc_widget() { ?>
  <script>window.ChatWidget={botId:"YOUR_BOT_ID"};</script>
  <script src="https://cdn.tthc.vn/widget.js" async></script>
<?php }
add_action('wp_footer','add_tthc_widget');`,
  wix: `// Wix – Vào Settings > Advanced > Custom Code
window.ChatWidget = { botId: "YOUR_BOT_ID" };`,
  squarespace: `<!-- Squarespace – Settings > Advanced > Code Injection -->
<script>window.ChatWidget={botId:"YOUR_BOT_ID"};</script>
<script src="https://cdn.tthc.vn/widget.js" async></script>`,
  webflow: `<!-- Webflow – Project Settings > Custom Code > Footer -->
<script>window.ChatWidget={botId:"YOUR_BOT_ID"};</script>
<script src="https://cdn.tthc.vn/widget.js" async></script>`,
  webnode: `<!-- Webnode – SEO > Footer Code -->
<script>window.ChatWidget={botId:"YOUR_BOT_ID"};</script>
<script src="https://cdn.tthc.vn/widget.js" async></script>`,
};

export default function ChannelsInstallationTab() {
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [platform, setPlatform] = useState('manual');
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(CODE_SNIPPETS[platform] ?? '').then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="space-y-7">
      <section>
        <h3 className="text-sm font-semibold text-slate-700 mb-2">URL website</h3>
        <input
          type="url"
          value={websiteUrl}
          onChange={(e) => setWebsiteUrl(e.target.value)}
          className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
          placeholder="https://example.com"
        />
      </section>

      <section>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Nền tảng</h3>
        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPlatform(p.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-xl border transition-all cursor-pointer ${
                platform === p.id
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/20'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-blue-600'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-slate-700">Đoạn mã nhúng</h3>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 font-medium transition-colors cursor-pointer"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Đã sao chép' : 'Sao chép'}
          </button>
        </div>
        <pre className="bg-slate-900 text-slate-100 text-xs p-4 rounded-xl overflow-x-auto leading-relaxed whitespace-pre-wrap font-mono border border-slate-800">
          {CODE_SNIPPETS[platform]}
        </pre>
      </section>
    </div>
  );
}
