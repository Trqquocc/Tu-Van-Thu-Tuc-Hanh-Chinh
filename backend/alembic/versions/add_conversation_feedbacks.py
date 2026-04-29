"""add conversation_feedbacks table.

Revision ID: feedback_001
Revises: rbac_001
Create Date: 2026-04-29
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql

revision = "feedback_001"
down_revision = "rbac_001"
branch_labels = None
depends_on = None


def _inspector():
    return inspect(op.get_bind())


def _has_table(name: str) -> bool:
    return _inspector().has_table(name)


def _has_index(table: str, index_name: str) -> bool:
    if not _has_table(table):
        return False
    return any(i["name"] == index_name for i in _inspector().get_indexes(table))


def upgrade():
    if not _has_table("conversation_feedbacks"):
        op.create_table(
            "conversation_feedbacks",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column(
                "conversation_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("conversations.id"),
                nullable=False,
            ),
            sa.Column(
                "visitor_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("visitors.id"),
                nullable=False,
            ),
            sa.Column("rating", sa.Integer(), nullable=False),
            sa.Column("comment", sa.Text(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
        )
    if not _has_index("conversation_feedbacks", "ix_conversation_feedbacks_conversation_id"):
        op.create_index(
            "ix_conversation_feedbacks_conversation_id",
            "conversation_feedbacks",
            ["conversation_id"],
        )
    if not _has_index("conversation_feedbacks", "ix_conversation_feedbacks_visitor_id"):
        op.create_index(
            "ix_conversation_feedbacks_visitor_id",
            "conversation_feedbacks",
            ["visitor_id"],
        )


def downgrade():
    if _has_index("conversation_feedbacks", "ix_conversation_feedbacks_visitor_id"):
        op.drop_index("ix_conversation_feedbacks_visitor_id", table_name="conversation_feedbacks")
    if _has_index("conversation_feedbacks", "ix_conversation_feedbacks_conversation_id"):
        op.drop_index("ix_conversation_feedbacks_conversation_id", table_name="conversation_feedbacks")
    if _has_table("conversation_feedbacks"):
        op.drop_table("conversation_feedbacks")
