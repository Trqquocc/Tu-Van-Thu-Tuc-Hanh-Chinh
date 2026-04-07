"""Re-encrypt all channel_integrations secrets from OLD_KEY to the current key.

Usage:
    OLD_KEY=... ENCRYPTION_KEY=... docker compose exec -T backend python scripts/reencrypt_channel_secrets.py

Reads OLD_KEY from env, decrypts each encrypted column with it, re-encrypts with
the current app.services.channels.crypto key, and writes back. Idempotent only
per-run; do NOT run twice with the same OLD_KEY.
"""
import asyncio
import os
import sys

from cryptography.fernet import Fernet, InvalidToken
from sqlalchemy import select

from app.database import async_session
from app.models.channel_integration import ChannelIntegration
from app.services.channels.crypto import encrypt as encrypt_new

ENC_COLS = (
    "app_id_enc",
    "app_secret_enc",
    "access_token_enc",
    "refresh_token_enc",
    "webhook_secret_enc",
)


async def main() -> None:
    old_key = os.getenv("OLD_KEY")
    if not old_key:
        sys.exit("OLD_KEY env var required")
    old = Fernet(old_key.encode())

    async with async_session() as db:
        rows = (await db.execute(select(ChannelIntegration))).scalars().all()
        for row in rows:
            for col in ENC_COLS:
                ct = getattr(row, col)
                if not ct:
                    continue
                try:
                    plain = old.decrypt(ct.encode()).decode()
                except InvalidToken:
                    print(f"  {row.id} / {col}: cannot decrypt with OLD_KEY — skipping")
                    continue
                setattr(row, col, encrypt_new(plain))
            print(f"re-encrypted integration {row.id} ({row.platform})")
        await db.commit()
    print("Done.")


if __name__ == "__main__":
    asyncio.run(main())
