"""backfill conversations.channel_id for legacy FB/Zalo conversations

Revision ID: o5p6q7r8s9t0
Revises: n4o5p6q7r8s9
Create Date: 2026-04-08

Legacy conversations created before ``channel_id`` was populated in the ingest
pipeline carry NULL on that column. The agent-send path needs it to resolve
the outbound ChannelIntegration, otherwise staff replies silently fail to
reach the end user on Facebook/Zalo.

This migration backfills NULL ``channel_id`` values from channel_integrations
matched by ``conversations.source = channel_integrations.platform``. For
tenants with a single integration per platform this is unambiguous; when
multiple integrations share the same platform we skip (safer to leave NULL
and let the runtime fallback pick one than to assign the wrong page).
"""
from alembic import op


revision = "o5p6q7r8s9t0"
down_revision = "n4o5p6q7r8s9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Only backfill rows where exactly one integration exists for that platform.
    op.execute(
        """
        UPDATE conversations c
        SET channel_id = sub.channel_id
        FROM (
            SELECT platform, MIN(channel_id::text)::uuid AS channel_id
            FROM channel_integrations
            WHERE platform IN ('facebook', 'zalo')
            GROUP BY platform
            HAVING COUNT(*) = 1
        ) sub
        WHERE c.channel_id IS NULL
          AND c.source = sub.platform
        """
    )


    # Fix legacy rows where source was left at the 'web' default but the
    # visitor was actually created by a platform integration (facebook/zalo).
    # Symptom: inbox badge shows "web" for FB/Zalo conversations.
    op.execute(
        """
        UPDATE conversations c
        SET source = v.platform
        FROM visitors v
        WHERE c.visitor_id = v.id
          AND v.platform IN ('facebook', 'zalo')
          AND (c.source IS NULL OR c.source = 'web')
        """
    )


def downgrade() -> None:
    # Non-destructive backfill — no-op on downgrade.
    pass
