"""add lead form fields to widget_configs

Revision ID: c3d4e5f6g7h8
Revises: b2c3d4e5f6g7
Create Date: 2026-04-07 09:24:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB


# revision identifiers, used by Alembic.
revision: str = 'c3d4e5f6g7h8'
down_revision: Union[str, None] = 'b2c3d4e5f6g7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'widget_configs',
        sa.Column('lead_form_mode', sa.String(length=20), nullable=True, server_default='disabled'),
    )
    op.add_column(
        'widget_configs',
        sa.Column(
            'lead_form_intro',
            sa.Text(),
            nullable=True,
            server_default='Vui lòng để lại thông tin để chúng tôi hỗ trợ bạn tốt hơn.',
        ),
    )
    op.add_column(
        'widget_configs',
        sa.Column(
            'lead_form_fields',
            JSONB(),
            nullable=True,
            server_default='{"name": true, "phone": true, "email": false}',
        ),
    )
    op.add_column(
        'widget_configs',
        sa.Column('gdpr_enabled', sa.Boolean(), nullable=True, server_default='false'),
    )
    op.add_column(
        'widget_configs',
        sa.Column(
            'gdpr_text',
            sa.Text(),
            nullable=True,
            server_default='Tôi đồng ý với chính sách bảo mật và điều khoản sử dụng.',
        ),
    )


def downgrade() -> None:
    op.drop_column('widget_configs', 'gdpr_text')
    op.drop_column('widget_configs', 'gdpr_enabled')
    op.drop_column('widget_configs', 'lead_form_fields')
    op.drop_column('widget_configs', 'lead_form_intro')
    op.drop_column('widget_configs', 'lead_form_mode')
