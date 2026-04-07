from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginResponse(BaseModel):
    # Normal successful login
    access_token: Optional[str] = None
    token_type: str = "bearer"
    # 2FA flow
    requires_2fa: bool = False
    must_setup_2fa: bool = False
    temp_token: Optional[str] = None


class Verify2FARequest(BaseModel):
    temp_token: str
    code: str  # 6-digit TOTP OR recovery code


class TwoFactorSetupResponse(BaseModel):
    secret: str
    otpauth_uri: str


class TwoFactorEnableRequest(BaseModel):
    code: str


class TwoFactorEnableResponse(BaseModel):
    recovery_codes: List[str]


class TwoFactorDisableRequest(BaseModel):
    password: str
    code: Optional[str] = None  # TOTP or recovery code (required if currently enabled)


class AgentResponse(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: str
    is_active: bool
    totp_enabled: bool = False

    model_config = {"from_attributes": True}


class SecuritySettings(BaseModel):
    require_2fa_all: bool = False
