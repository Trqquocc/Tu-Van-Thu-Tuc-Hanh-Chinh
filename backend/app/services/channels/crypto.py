"""Fernet wrapper for encrypting channel credentials at rest.

Key resolved from settings.encryption_key. In dev, if empty, an ephemeral key is
generated and a warning logged — production MUST set ENCRYPTION_KEY in env.
"""
import logging

from cryptography.fernet import Fernet, InvalidToken

from app.config import settings

logger = logging.getLogger(__name__)


def _resolve_key() -> bytes:
    if settings.encryption_key:
        return settings.encryption_key.encode()
    key = Fernet.generate_key()
    logger.warning("ENCRYPTION_KEY not set — generated ephemeral key. Tokens will not survive restart!")
    return key


_fernet = Fernet(_resolve_key())


def encrypt(plaintext: str | None) -> str | None:
    if plaintext is None:
        return None
    return _fernet.encrypt(plaintext.encode()).decode()


def decrypt(ciphertext: str | None) -> str | None:
    if ciphertext is None:
        return None
    try:
        return _fernet.decrypt(ciphertext.encode()).decode()
    except InvalidToken:
        logger.error("Failed to decrypt token — wrong ENCRYPTION_KEY?")
        raise
