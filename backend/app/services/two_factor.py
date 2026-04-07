"""TOTP-based 2FA service: secret/QR generation, code verification, recovery codes."""
from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone
from typing import List, Optional
from uuid import UUID

import bcrypt
import pyotp
from fastapi import HTTPException, status
from jose import JWTError, jwt

from app.config import settings

TOTP_ISSUER = "Tư vấn TTHC"
TEMP_TOKEN_PURPOSE_2FA = "2fa_login"
TEMP_TOKEN_PURPOSE_SETUP = "2fa_setup"
TEMP_TOKEN_TTL_MIN = 5


# ---------- Secret / QR ----------

def generate_totp_secret() -> str:
    return pyotp.random_base32()


def build_provisioning_uri(secret: str, email: str) -> str:
    return pyotp.totp.TOTP(secret).provisioning_uri(name=email, issuer_name=TOTP_ISSUER)


def verify_totp_code(secret: str, code: str) -> bool:
    if not secret or not code:
        return False
    code = code.strip().replace(" ", "")
    if not code.isdigit() or len(code) != 6:
        return False
    return pyotp.TOTP(secret).verify(code, valid_window=1)


# ---------- Recovery codes ----------

def generate_recovery_codes(n: int = 10) -> List[str]:
    """Return plaintext codes (show once to user)."""
    return [f"{secrets.token_hex(2)}-{secrets.token_hex(2)}-{secrets.token_hex(2)}" for _ in range(n)]


def hash_recovery_codes(codes: List[str]) -> List[str]:
    return [bcrypt.hashpw(c.encode(), bcrypt.gensalt()).decode() for c in codes]


def consume_recovery_code(hashed_codes: List[str], provided: str) -> Optional[List[str]]:
    """If `provided` matches any hashed code, return new list with that code removed; else None."""
    provided_b = provided.strip().encode()
    for i, h in enumerate(hashed_codes):
        try:
            if bcrypt.checkpw(provided_b, h.encode()):
                return hashed_codes[:i] + hashed_codes[i + 1 :]
        except ValueError:
            continue
    return None


# ---------- Temp token (short-lived, single-purpose) ----------

def create_temp_token(agent_id: UUID, purpose: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=TEMP_TOKEN_TTL_MIN)
    payload = {"sub": str(agent_id), "purpose": purpose, "exp": expire}
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_temp_token(token: str, expected_purpose: str) -> UUID:
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
        if payload.get("purpose") != expected_purpose:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token không hợp lệ")
        return UUID(payload["sub"])
    except (JWTError, KeyError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token đã hết hạn hoặc không hợp lệ")
