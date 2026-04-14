from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Database
    database_url: str = "postgresql+asyncpg://tthc_user:tthc_pass@db:5432/tthc_chat"

    # Coze API
    coze_api_base_url: str = "https://api.coze.com"
    coze_bot_id: str = ""
    coze_pat: str = ""

    # Auth
    jwt_secret: str = "change-this-to-a-random-secret-key"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 480

    # App
    cors_origins: list[str] = ["http://localhost:5173", "http://localhost:5174"]

    # Channel integration
    encryption_key: str = ""  # Fernet key (urlsafe base64, 32 bytes). Auto-generated if empty (dev only)
    public_base_url: str = "http://localhost:8000"  # used as OAuth callback / webhook host
    frontend_url: str = ""  # SPA origin for post-OAuth redirects; falls back to public_base_url if empty
    fb_webhook_verify_token: str = ""  # global token used by FB Dashboard webhook verification (GET handshake)

    # Observability
    sentry_dsn: str = ""  # empty = Sentry disabled
    app_env: str = "development"  # development | staging | production

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


settings = Settings()
