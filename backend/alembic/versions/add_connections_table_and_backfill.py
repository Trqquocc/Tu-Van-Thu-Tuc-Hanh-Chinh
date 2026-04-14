"""add connections table, connection_id FK on channel_integrations, and backfill

Creates the unified `connections` table (FB + Zalo platform apps), copies all
`facebook_apps` rows into it with platform='facebook' (preserving IDs so existing
FKs remain valid), adds `channel_integrations.connection_id` FK column, then
backfills:
  - FB rows: connection_id = facebook_app_id  (1-to-1 copy, IDs preserved)
  - Zalo rows: decrypt app_id_enc + app_secret_enc, dedupe by (app_id, sha256(secret)),
               insert synthetic Connection rows, then set connection_id.
    If ENCRYPTION_KEY is absent at migration time, Zalo backfill is skipped with
    a logged warning — it is safe to re-run the Zalo portion later via a management
    command once the key is available.

NOTE: `facebook_apps` table and `channel_integrations.facebook_app_id` column are
NOT dropped here — they remain for rollback safety until Phase 05 cleanup.

Revision ID: m3n4o5p6q7r8
Revises: l2m3n4o5p6q7
Create Date: 2026-04-08
"""
import hashlib
import logging
import uuid

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, UUID

logger = logging.getLogger("alembic.env")

revision = "m3n4o5p6q7r8"
down_revision = "l2m3n4o5p6q7"
branch_labels = None
depends_on = None


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _get_fernet():
    """Return a Fernet instance using ENCRYPTION_KEY from app config.

    Returns None if the key is missing/empty (dev environments without key set).
    """
    try:
        from app.config import settings
        from cryptography.fernet import Fernet

        key = settings.encryption_key
        if not key:
            return None
        return Fernet(key.encode())
    except Exception as exc:  # noqa: BLE001
        logger.warning("Could not load ENCRYPTION_KEY for Zalo backfill: %s", exc)
        return None


def _decrypt_safe(fernet, ciphertext: str | None) -> str | None:
    """Decrypt ciphertext; return None on any failure (wrong key, null input)."""
    if fernet is None or ciphertext is None:
        return None
    try:
        return fernet.decrypt(ciphertext.encode()).decode()
    except Exception:  # noqa: BLE001
        return None


def _secret_key(app_id: str, secret_plain: str) -> str:
    """Stable dedup key: sha256(app_id + ':' + secret_plain)."""
    raw = f"{app_id}:{secret_plain}".encode()
    return hashlib.sha256(raw).hexdigest()


# ---------------------------------------------------------------------------
# Upgrade
# ---------------------------------------------------------------------------

def upgrade() -> None:
    # ------------------------------------------------------------------
    # 1. Create `connections` table
    # ------------------------------------------------------------------
    op.create_table(
        "connections",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("platform", sa.String(20), nullable=False),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("app_id", sa.String(100), nullable=False),
        sa.Column("app_secret_enc", sa.Text, nullable=False),
        sa.Column("verify_token", sa.String(100), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="active"),
        sa.Column("webhook_subscribed", sa.Boolean, nullable=False, server_default="false"),
        sa.Column("meta", JSONB, nullable=False, server_default="{}"),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.UniqueConstraint("platform", "app_id", name="uq_connections_platform_app_id"),
    )
    op.create_index("ix_connections_tenant_id", "connections", ["tenant_id"])
    op.create_index("ix_connections_platform", "connections", ["platform"])

    # ------------------------------------------------------------------
    # 2. Copy all facebook_apps → connections preserving IDs
    #    Raw SQL avoids SQLAlchemy ORM session; runs inside the migration txn.
    # ------------------------------------------------------------------
    bind = op.get_bind()
    bind.execute(sa.text("""
        INSERT INTO connections
            (id, platform, name, app_id, app_secret_enc, verify_token,
             status, webhook_subscribed, meta, created_at, updated_at)
        SELECT
            id,
            'facebook',
            name,
            app_id,
            app_secret_enc,
            verify_token,
            status,
            webhook_subscribed,
            meta,
            created_at,
            updated_at
        FROM facebook_apps
        ON CONFLICT (platform, app_id) DO NOTHING
    """))

    fb_count = bind.execute(sa.text(
        "SELECT count(*) FROM connections WHERE platform = 'facebook'"
    )).scalar()
    logger.info("Copied %s facebook_apps rows → connections", fb_count)

    # ------------------------------------------------------------------
    # 3. Add connection_id FK column to channel_integrations
    # ------------------------------------------------------------------
    op.add_column(
        "channel_integrations",
        sa.Column("connection_id", UUID(as_uuid=True), nullable=True),
    )
    op.create_foreign_key(
        "fk_channel_integrations_connection_id",
        "channel_integrations",
        "connections",
        ["connection_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index(
        "ix_channel_integrations_connection_id",
        "channel_integrations",
        ["connection_id"],
    )

    # ------------------------------------------------------------------
    # 4. Backfill FB: connection_id = facebook_app_id (IDs match exactly)
    # ------------------------------------------------------------------
    bind.execute(sa.text("""
        UPDATE channel_integrations
        SET connection_id = facebook_app_id
        WHERE platform = 'facebook'
          AND facebook_app_id IS NOT NULL
          AND connection_id IS NULL
    """))

    fb_linked = bind.execute(sa.text(
        "SELECT count(*) FROM channel_integrations WHERE platform='facebook' AND connection_id IS NOT NULL"
    )).scalar()
    logger.info("Backfilled %s FB channel_integrations.connection_id", fb_linked)

    # ------------------------------------------------------------------
    # 5. Backfill Zalo: decrypt, dedupe by (app_id, sha256(secret)),
    #    insert synthetic Connection rows, update channel_integrations.
    #    Skipped (with warning) if ENCRYPTION_KEY is unavailable.
    # ------------------------------------------------------------------
    fernet = _get_fernet()
    if fernet is None:
        logger.warning(
            "ENCRYPTION_KEY not available — skipping Zalo connection backfill. "
            "Run again once the key is set (migration is idempotent for this step)."
        )
        return

    # Fetch all Zalo rows
    zalo_rows = bind.execute(sa.text("""
        SELECT id, app_id_enc, app_secret_enc
        FROM channel_integrations
        WHERE platform = 'zalo'
          AND connection_id IS NULL
    """)).fetchall()

    if not zalo_rows:
        logger.info("No Zalo channel_integrations rows need backfilling.")
        return

    # Dedupe: map stable_key → connection_id (new UUID)
    secret_key_to_conn_id: dict[str, uuid.UUID] = {}
    # Also track which ci rows map to which connection
    ci_to_conn: list[tuple[uuid.UUID, uuid.UUID]] = []  # (ci_id, conn_id)

    failed_decrypt = 0

    for row in zalo_rows:
        ci_id = row[0]
        app_id_plain = _decrypt_safe(fernet, row[1])
        secret_plain = _decrypt_safe(fernet, row[2])

        if app_id_plain is None or secret_plain is None:
            failed_decrypt += 1
            logger.warning(
                "Could not decrypt Zalo credentials for channel_integration %s — skipping row.",
                ci_id,
            )
            continue

        key = _secret_key(app_id_plain, secret_plain)
        if key not in secret_key_to_conn_id:
            # Re-encrypt secret for Connection row using same fernet key
            new_conn_id = uuid.uuid4()
            secret_key_to_conn_id[key] = new_conn_id

            bind.execute(sa.text("""
                INSERT INTO connections
                    (id, platform, name, app_id, app_secret_enc,
                     verify_token, status, webhook_subscribed, meta)
                VALUES
                    (:id, 'zalo', :name, :app_id, :app_secret_enc,
                     NULL, 'active', false, '{}')
                ON CONFLICT (platform, app_id) DO NOTHING
            """), {
                "id": new_conn_id,
                "name": f"Zalo App (migrated) {app_id_plain[:8]}",
                "app_id": app_id_plain,
                # Store the already-encrypted ciphertext directly — same key
                "app_secret_enc": row[2],
            })

            # Re-read to handle ON CONFLICT DO NOTHING (app_id might already exist)
            existing = bind.execute(sa.text("""
                SELECT id FROM connections
                WHERE platform = 'zalo' AND app_id = :app_id
            """), {"app_id": app_id_plain}).fetchone()
            if existing:
                secret_key_to_conn_id[key] = existing[0]

        ci_to_conn.append((ci_id, secret_key_to_conn_id[key]))

    # Bulk-update connection_id on channel_integrations
    for ci_id, conn_id in ci_to_conn:
        bind.execute(sa.text("""
            UPDATE channel_integrations
            SET connection_id = :conn_id
            WHERE id = :ci_id
        """), {"conn_id": conn_id, "ci_id": ci_id})

    zalo_linked = bind.execute(sa.text(
        "SELECT count(*) FROM channel_integrations WHERE platform='zalo' AND connection_id IS NOT NULL"
    )).scalar()
    zalo_conn_count = bind.execute(sa.text(
        "SELECT count(*) FROM connections WHERE platform='zalo'"
    )).scalar()

    logger.info(
        "Zalo backfill: inserted %s connection rows, linked %s channel_integrations "
        "(%s rows skipped due to decrypt failure).",
        zalo_conn_count, zalo_linked, failed_decrypt,
    )


# ---------------------------------------------------------------------------
# Downgrade — reverses additive changes; does NOT restore deleted data
# ---------------------------------------------------------------------------

def downgrade() -> None:
    bind = op.get_bind()

    # Clear connection_id before dropping FK
    bind.execute(sa.text(
        "UPDATE channel_integrations SET connection_id = NULL"
    ))

    op.drop_index("ix_channel_integrations_connection_id", table_name="channel_integrations")
    op.drop_constraint(
        "fk_channel_integrations_connection_id",
        "channel_integrations",
        type_="foreignkey",
    )
    op.drop_column("channel_integrations", "connection_id")

    op.drop_index("ix_connections_platform", table_name="connections")
    op.drop_index("ix_connections_tenant_id", table_name="connections")
    op.drop_table("connections")
