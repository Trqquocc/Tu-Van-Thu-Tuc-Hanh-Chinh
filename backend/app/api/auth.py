"""Authentication endpoints: login (with optional 2FA step) and profile."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.agent import Agent
from app.schemas.auth import (
    AgentResponse,
    LoginRequest,
    LoginResponse,
    MeResponse,
    OrganizationBrief,
    TwoFactorDisableRequest,
    TwoFactorEnableRequest,
    TwoFactorEnableResponse,
    TwoFactorSetupResponse,
    Verify2FARequest,
)
from app.models.organization import Organization
from fastapi import Request
from app.services.auth import create_access_token, get_current_agent, verify_password
from app.services.system_settings import get_security_settings
from app.services.two_factor import (
    TEMP_TOKEN_PURPOSE_2FA,
    TEMP_TOKEN_PURPOSE_SETUP,
    build_provisioning_uri,
    consume_recovery_code,
    create_temp_token,
    decode_temp_token,
    generate_recovery_codes,
    generate_totp_secret,
    hash_recovery_codes,
    verify_totp_code,
)

router = APIRouter()


async def _load_agent(db: AsyncSession, agent_id) -> Agent:
    agent = (await db.execute(select(Agent).where(Agent.id == agent_id))).scalar_one_or_none()
    if not agent or not agent.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Tài khoản không khả dụng")
    return agent


async def _check_org_not_locked_or_deleted(db: AsyncSession, agent: Agent) -> None:
    """Reject login if the agent's org is locked or soft-deleted.

    super_admin has no org and is always allowed through.
    """
    if agent.role == "super_admin" or agent.organization_id is None:
        return
    org = (
        await db.execute(select(Organization).where(Organization.id == agent.organization_id))
    ).scalar_one_or_none()
    if org is None:
        return  # orphan — let normal auth continue; org integrity issue surfaced elsewhere
    if org.status == "locked":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Đơn vị đã bị tạm khóa, không thể đăng nhập",
        )
    if org.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Đơn vị đã bị xóa",
        )


@router.post("/login", response_model=LoginResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Agent).where(Agent.email == body.email))
    agent = result.scalar_one_or_none()

    if not agent or not verify_password(body.password, agent.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email hoặc mật khẩu không đúng")
    if not agent.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tài khoản đã bị vô hiệu hóa")

    # Reject if org is locked or deleted
    await _check_org_not_locked_or_deleted(db, agent)

    # Already has 2FA → request OTP step
    if agent.totp_enabled:
        return LoginResponse(
            requires_2fa=True,
            temp_token=create_temp_token(agent.id, TEMP_TOKEN_PURPOSE_2FA),
        )

    # System may force all users to enable 2FA
    security = await get_security_settings(db)
    if security.get("require_2fa_all"):
        return LoginResponse(
            must_setup_2fa=True,
            temp_token=create_temp_token(agent.id, TEMP_TOKEN_PURPOSE_SETUP),
        )

    return LoginResponse(access_token=create_access_token(agent))


@router.post("/login/verify-2fa", response_model=LoginResponse)
async def verify_2fa(body: Verify2FARequest, db: AsyncSession = Depends(get_db)):
    agent_id = decode_temp_token(body.temp_token, TEMP_TOKEN_PURPOSE_2FA)
    agent = await _load_agent(db, agent_id)

    # Re-check org status at 2FA completion — org may have been locked between steps
    await _check_org_not_locked_or_deleted(db, agent)

    if not agent.totp_enabled or not agent.totp_secret:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="2FA chưa được kích hoạt")

    # Try TOTP first
    if verify_totp_code(agent.totp_secret, body.code):
        return LoginResponse(access_token=create_access_token(agent))

    # Fallback: recovery code (one-time)
    remaining = consume_recovery_code(agent.recovery_codes or [], body.code)
    if remaining is not None:
        agent.recovery_codes = remaining
        await db.commit()
        return LoginResponse(access_token=create_access_token(agent))

    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Mã xác thực không đúng")


# ---------- 2FA management (authenticated) ----------

@router.post("/2fa/setup", response_model=TwoFactorSetupResponse)
async def setup_2fa(
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Generate a new secret (stored but not yet enabled) and return QR URI."""
    secret = generate_totp_secret()
    agent.totp_secret = secret
    await db.commit()
    return TwoFactorSetupResponse(secret=secret, otpauth_uri=build_provisioning_uri(secret, agent.email))


@router.post("/2fa/setup-from-temp", response_model=TwoFactorSetupResponse)
async def setup_2fa_from_temp(
    temp_token: str,
    db: AsyncSession = Depends(get_db),
):
    """Variant used right after login when system forces 2FA setup."""
    agent_id = decode_temp_token(temp_token, TEMP_TOKEN_PURPOSE_SETUP)
    agent = await _load_agent(db, agent_id)
    secret = generate_totp_secret()
    agent.totp_secret = secret
    await db.commit()
    return TwoFactorSetupResponse(secret=secret, otpauth_uri=build_provisioning_uri(secret, agent.email))


@router.post("/2fa/enable", response_model=TwoFactorEnableResponse)
async def enable_2fa(
    body: TwoFactorEnableRequest,
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    if not agent.totp_secret:
        raise HTTPException(status_code=400, detail="Chưa khởi tạo bí mật 2FA — gọi /2fa/setup trước")
    if not verify_totp_code(agent.totp_secret, body.code):
        raise HTTPException(status_code=400, detail="Mã xác thực không đúng")

    plain_codes = generate_recovery_codes()
    agent.recovery_codes = hash_recovery_codes(plain_codes)
    agent.totp_enabled = True
    await db.commit()
    return TwoFactorEnableResponse(recovery_codes=plain_codes)


@router.post("/2fa/enable-from-temp", response_model=LoginResponse)
async def enable_2fa_from_temp(
    temp_token: str,
    body: TwoFactorEnableRequest,
    db: AsyncSession = Depends(get_db),
):
    """Enable 2FA during forced setup flow and return access token."""
    agent_id = decode_temp_token(temp_token, TEMP_TOKEN_PURPOSE_SETUP)
    agent = await _load_agent(db, agent_id)
    if not agent.totp_secret:
        raise HTTPException(status_code=400, detail="Chưa khởi tạo bí mật 2FA")
    if not verify_totp_code(agent.totp_secret, body.code):
        raise HTTPException(status_code=400, detail="Mã xác thực không đúng")

    plain_codes = generate_recovery_codes()
    agent.recovery_codes = hash_recovery_codes(plain_codes)
    agent.totp_enabled = True
    await db.commit()

    # Return token + recovery codes via a custom dict (LoginResponse doesn't hold codes)
    from fastapi.responses import JSONResponse
    return JSONResponse(
        {
            "access_token": create_access_token(agent),
            "token_type": "bearer",
            "recovery_codes": plain_codes,
        }
    )


@router.post("/2fa/disable")
async def disable_2fa(
    body: TwoFactorDisableRequest,
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    # Block disable if system policy requires 2FA for all
    security = await get_security_settings(db)
    if security.get("require_2fa_all"):
        raise HTTPException(status_code=403, detail="Hệ thống đang bắt buộc 2FA — không thể tắt")

    if not verify_password(body.password, agent.password_hash):
        raise HTTPException(status_code=400, detail="Mật khẩu không đúng")

    if agent.totp_enabled:
        if not body.code:
            raise HTTPException(status_code=400, detail="Cần mã xác thực")
        ok = verify_totp_code(agent.totp_secret or "", body.code) or (
            consume_recovery_code(agent.recovery_codes or [], body.code) is not None
        )
        if not ok:
            raise HTTPException(status_code=400, detail="Mã xác thực không đúng")

    agent.totp_enabled = False
    agent.totp_secret = None
    agent.recovery_codes = None
    await db.commit()
    return {"ok": True}


@router.get("/me", response_model=MeResponse)
async def get_me(
    request: Request,
    agent: Agent = Depends(get_current_agent),
    db: AsyncSession = Depends(get_db),
):
    """Profile + (for super_admin) current impersonation context."""
    home_org = None
    if agent.organization_id is not None:
        row = (await db.execute(select(Organization).where(Organization.id == agent.organization_id))).scalar_one_or_none()
        home_org = OrganizationBrief.model_validate(row) if row else None

    acting_org_id = getattr(request.state, "acting_org_id", None)
    acting_org = None
    if acting_org_id is not None:
        row = (await db.execute(select(Organization).where(Organization.id == acting_org_id))).scalar_one_or_none()
        acting_org = OrganizationBrief.model_validate(row) if row else None

    return MeResponse(
        id=agent.id,
        email=agent.email,
        full_name=agent.full_name,
        role=agent.role,
        organization_id=agent.organization_id,
        organization=home_org,
        is_active=agent.is_active,
        totp_enabled=agent.totp_enabled,
        acting_org_id=acting_org_id,
        acting_organization=acting_org,
    )
