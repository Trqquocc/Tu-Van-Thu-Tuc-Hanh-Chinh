"""Demo chatbox page — standalone page to try the chat widget."""

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

router = APIRouter()


@router.get("/demo", response_class=HTMLResponse)
async def demo_page(request: Request):
    """Serve a demo page with the embedded chat widget."""
    # Derive the base URL from the incoming request
    scheme = request.headers.get("x-forwarded-proto", request.url.scheme)
    host = request.headers.get("x-forwarded-host", request.headers.get("host", "localhost:8000"))
    base_url = f"{scheme}://{host}"

    return f"""<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Demo Chat - Tư vấn Thủ tục Hành chính</title>
  <style>
    * {{ margin: 0; padding: 0; box-sizing: border-box; }}

    body {{
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }}

    .demo-container {{
      text-align: center;
      color: white;
      max-width: 600px;
    }}

    .demo-container h1 {{
      font-size: 2rem;
      margin-bottom: 12px;
      text-shadow: 0 2px 4px rgba(0,0,0,0.2);
    }}

    .demo-container p {{
      font-size: 1.1rem;
      opacity: 0.9;
      margin-bottom: 24px;
      line-height: 1.6;
    }}

    .info-card {{
      background: rgba(255,255,255,0.15);
      backdrop-filter: blur(10px);
      border-radius: 16px;
      padding: 24px;
      margin-top: 20px;
      text-align: left;
    }}

    .info-card h3 {{
      font-size: 1rem;
      margin-bottom: 12px;
      opacity: 0.95;
    }}

    .code-block {{
      background: rgba(0,0,0,0.3);
      border-radius: 8px;
      padding: 16px;
      font-family: 'Fira Code', 'Courier New', monospace;
      font-size: 0.85rem;
      overflow-x: auto;
      white-space: pre;
      line-height: 1.5;
    }}

    .arrow-hint {{
      margin-top: 24px;
      font-size: 1rem;
      animation: bounce 2s infinite;
    }}

    @keyframes bounce {{
      0%, 100% {{ transform: translateY(0); }}
      50% {{ transform: translateY(-8px); }}
    }}
  </style>
</head>
<body>
  <div class="demo-container">
    <h1>Demo Chatbox Tư vấn TTHC</h1>
    <p>
      Bấm vào nút chat ở góc phải bên dưới để thử trải nghiệm chatbox.
      AI sẽ tự động trả lời khi không có nhân viên tham gia hội thoại.
    </p>

    <div class="info-card">
      <h3>Tích hợp vào website của bạn:</h3>
      <div class="code-block">&lt;script
  src="{base_url}/widget/tthc-chat.js"
  data-server="{base_url}"&gt;
&lt;/script&gt;</div>
    </div>

    <div class="arrow-hint">
      👇 Bấm nút chat bên dưới để thử
    </div>
  </div>

  <!-- Embed the chat widget -->
  <script src="/widget/tthc-chat.js" data-server="{base_url}"></script>
</body>
</html>"""


@router.get("/demo/widget-test", response_class=HTMLResponse)
async def widget_test_page(request: Request, channel_id: str | None = None):
    """Minimal page for iframe preview in the channels settings."""
    scheme = request.headers.get("x-forwarded-proto", request.url.scheme)
    host = request.headers.get("x-forwarded-host", request.headers.get("host", "localhost:8000"))
    base_url = f"{scheme}://{host}"

    channel_attr = f' data-channel-id="{channel_id}"' if channel_id else ""

    return f"""<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Widget Test</title>
  <style>* {{ margin:0; padding:0; box-sizing:border-box; }} body {{ background:#f8fafc; min-height:100vh; }}</style>
</head>
<body>
  <script src="/widget/tthc-chat.js" data-server="{base_url}"{channel_attr}></script>
</body>
</html>"""
