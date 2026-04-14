"""add visitor type field

Revision ID: a1b2c3d4e5f6
Revises: 987fc19569c9
Create Date: 2026-04-04
"""
from alembic import op
import sqlalchemy as sa

revision = "a1b2c3d4e5f6"
down_revision = "987fc19569c9"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("visitors", sa.Column("type", sa.String(20), server_default="guest"))


def downgrade():
    op.drop_column("visitors", "type")
