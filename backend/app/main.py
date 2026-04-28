import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import settings

# Sentry — active only when SENTRY_DSN is set. Safe no-op otherwise.
if settings.sentry_dsn:
    import sentry_sdk

    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        environment=settings.app_env,
        traces_sample_rate=0.05,
        send_default_pii=False,
    )
from app.api.alerts import router as alerts_router
from app.api.audit_logs import router as audit_logs_router
from app.api.auth import router as auth_router
from app.api.bot_config import router as bot_config_router
from app.api.channel_integrations import router as channel_integrations_router
from app.api.connections import router as connections_router
from app.api.conversations import router as conversations_router
from app.api.messages import router as messages_router
from app.api.smtp_settings import router as smtp_settings_router
from app.api.webhooks_facebook import router as webhooks_facebook_router
from app.api.webhooks_zalo import router as webhooks_zalo_router
from app.api.widget_config import router as widget_config_router
from app.api.demo import router as demo_router
from app.api.visitors import router as visitors_router
from app.api.visitors_bulk import router as visitors_bulk_router
from app.api.visitors_public import router as visitors_public_router
from app.api.agents import router as agents_router
from app.api.agents_admin import router as agents_admin_router
from app.api.teams import router as teams_router
from app.api.uploads import router as uploads_router
from app.api.knowledge_base import router as kb_router
from app.api.coze_bots import router as coze_bots_router
from app.api.reports import router as reports_router
from app.api.me import router as me_router
from app.api.permissions import router as permissions_router
from app.api.user_reports import router as user_reports_router
from app.api.security_settings import router as security_settings_router
from app.services.channels.token_scheduler import start_scheduler, stop_scheduler
from app.ws.chat import router as ws_chat_router
from app.ws.agent import router as ws_agent_router
from app.api.super_admin.organizations import router as super_admin_orgs_router
from app.api.super_admin.org_admins import router as super_admin_admins_router
from app.api.super_admin.impersonate import router as super_admin_impersonate_router
from app.api.super_admin.dashboard import router as super_admin_dashboard_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    start_scheduler()
    try:
        yield
    finally:
        stop_scheduler()


APP_VERSION = "3.0.0"
BUILD_TAG = "260415-1200"

app = FastAPI(title="Tư vấn TTHC - Live Chat API", version=APP_VERSION, lifespan=lifespan)


@app.get("/api/version")
async def get_version():
    return {"version": APP_VERSION, "build": BUILD_TAG}

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static file serving for uploads
os.makedirs("/app/uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="/app/uploads"), name="uploads")

# Zalo domain verification — serve static HTML files
ZALO_VERIFY_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "static", "zalo-verify")


@app.get("/api/channels/oauth/zalo/callback/{filename}")
async def zalo_verify_file(filename: str):
    """Serve Zalo domain verification HTML files (must have a filename)."""
    if not filename or filename.isspace():
        return {"error": "not found"}
    fpath = os.path.join(ZALO_VERIFY_DIR, os.path.basename(filename))
    if os.path.isfile(fpath):
        return FileResponse(fpath, media_type="text/html")
    return {"error": "not found"}

# REST API
app.include_router(auth_router, prefix="/api/auth", tags=["Xác thực"])
app.include_router(conversations_router, prefix="/api/conversations", tags=["Hội thoại"])
app.include_router(messages_router, prefix="/api/conversations", tags=["Tin nhắn"])
app.include_router(widget_config_router, prefix="/api/widget-config", tags=["Cấu hình widget"])
app.include_router(bot_config_router)
app.include_router(demo_router, tags=["Demo"])
app.include_router(visitors_router, prefix="/api/visitors", tags=["Khách"])
app.include_router(visitors_bulk_router, prefix="/api/visitors", tags=["Khách (bulk)"])
app.include_router(visitors_public_router, prefix="/api/visitors", tags=["Khách (public)"])
app.include_router(agents_router, prefix="/api/agents", tags=["Agent"])
app.include_router(agents_admin_router, prefix="/api/agents", tags=["Agent Admin"])
app.include_router(teams_router, prefix="/api/teams", tags=["Phòng ban"])
app.include_router(uploads_router, prefix="/api/uploads", tags=["Upload"])
app.include_router(kb_router, prefix="/api/knowledge-base", tags=["Knowledge Base"])
app.include_router(coze_bots_router)
app.include_router(reports_router, prefix="/api/reports", tags=["Báo cáo"])
app.include_router(me_router, prefix="/api/me", tags=["Me"])
app.include_router(permissions_router, prefix="/api/permissions", tags=["Phân quyền"])
app.include_router(user_reports_router, prefix="/api/user-reports", tags=["Report up"])
app.include_router(security_settings_router, prefix="/api/settings", tags=["Cài đặt hệ thống"])
app.include_router(smtp_settings_router, prefix="/api/settings", tags=["SMTP"])
app.include_router(channel_integrations_router, tags=["Channel Integrations"])
app.include_router(connections_router, tags=["Connections"])
app.include_router(webhooks_facebook_router, tags=["Webhooks"])
app.include_router(webhooks_zalo_router, tags=["Webhooks"])
app.include_router(alerts_router, tags=["Alerts"])
app.include_router(audit_logs_router, tags=["Audit"])

# Super-admin (multi-tenant management)
app.include_router(super_admin_orgs_router, prefix="/api/super-admin/organizations", tags=["Super Admin: Organizations"])
app.include_router(super_admin_admins_router, prefix="/api/super-admin/organizations", tags=["Super Admin: Org Admins"])
app.include_router(super_admin_impersonate_router, prefix="/api/super-admin/impersonate", tags=["Super Admin: Impersonate"])
app.include_router(super_admin_dashboard_router, prefix="/api/super-admin/dashboard", tags=["Super Admin: Dashboard"])

# WebSocket
app.include_router(ws_chat_router)
app.include_router(ws_agent_router)


@app.get("/api/health")
async def health_check():
    return {"status": "ok"}
