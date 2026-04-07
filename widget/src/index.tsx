import { createRoot } from 'react-dom/client';
import { Widget } from './Widget';

// ---------------------------------------------------------------------------
// Programmatic mount API — used by embedding sites or tests
// ---------------------------------------------------------------------------
export function mountTTHCChat(el: HTMLElement, serverUrl: string): void {
  const root = createRoot(el);
  root.render(<Widget serverUrl={serverUrl} />);
}

// ---------------------------------------------------------------------------
// Auto-mount via script tag
//
// Usage:
//   <script src="tthc-chat.js" data-server="https://api.example.com"></script>
//
// The script finds its own <script> tag, reads data-server, then mounts the
// widget into a host element appended directly to <body>.  A shadow root
// isolates widget styles from the host page.
// ---------------------------------------------------------------------------
(function autoMount() {
  // Wait for the DOM to be ready in case the script is in <head>
  function init() {
    // Locate the script tag that loaded this bundle
    const scripts = document.querySelectorAll<HTMLScriptElement>(
      'script[data-server]'
    );

    let serverUrl: string | null = null;
    scripts.forEach((s) => {
      // Prefer the last matching tag
      if (s.dataset.server) serverUrl = s.dataset.server;
    });

    if (!serverUrl) {
      // Fallback: look for any script whose src contains "tthc-chat"
      const allScripts = document.querySelectorAll<HTMLScriptElement>('script[src]');
      allScripts.forEach((s) => {
        if (s.src.includes('tthc-chat') && s.dataset.server) {
          serverUrl = s.dataset.server;
        }
      });
    }

    if (!serverUrl) {
      // Dev mode fallback: use current origin or localhost backend
      if (import.meta.env.DEV) {
        serverUrl = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:8000';
      } else {
        console.warn(
          '[TTHC Widget] Không tìm thấy data-server trên thẻ <script>. ' +
            'Thêm thuộc tính data-server="https://your-api.example.com" để tự động khởi động widget.'
        );
        return;
      }
    }

    // Create host element that will contain the shadow root
    const host = document.createElement('div');
    host.id = 'tthc-chat-host';
    host.style.cssText = [
      'position:fixed',
      'bottom:0',
      'right:0',
      'z-index:2147483647',
      'pointer-events:none', // let children handle their own pointer events
    ].join(';');
    document.body.appendChild(host);

    // Attach a shadow DOM so widget CSS is completely isolated from host page
    const shadow = host.attachShadow({ mode: 'open' });

    // Mount point inside shadow
    const mountPoint = document.createElement('div');
    mountPoint.style.pointerEvents = 'auto';
    shadow.appendChild(mountPoint);

    mountTTHCChat(mountPoint, serverUrl!);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
