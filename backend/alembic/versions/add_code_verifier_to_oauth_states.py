"""Add code_verifier column to oauth_states for Zalo PKCE.

Revision ID: zalo_pkce_001
Revises: None (standalone)
"""
from alembic import op
import sqlalchemy as sa

revision = "zalo_pkce_001"
down_revision = "o5p6q7r8s9t0"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("oauth_states", sa.Column("code_verifier", sa.String(128), nullable=True))


def downgrade():
    op.drop_column("oauth_states", "code_verifier")
