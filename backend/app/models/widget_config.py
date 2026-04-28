import uuid

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship

from app.models.base import Base


class WidgetConfig(Base):
    __tablename__ = "widget_configs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    # Owning organization (tenant). Required after backfill migration.
    organization_id = Column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    channel_name = Column(String(100), default="default")
    welcome_message = Column(
        Text,
        default="Xin chào! Tôi là trợ lý hành chính thông minh của TP. Đà Nẵng.\n"
        "Tôi có thể giúp bạn tra cứu thủ tục hành chính, hồ sơ cần chuẩn bị và quy trình thực hiện.\n"
        "Bạn cần hỗ trợ gì hôm nay?",
    )
    suggested_questions = Column(
        JSONB,
        default=["Đăng ký khai sinh", "Cấp phép xây dựng", "Thủ tục mở doanh nghiệp"],
    )
    header_title = Column(String(200), default="Tư vấn Thủ tục Hành chính")
    header_subtitle = Column(String(200), default="Thành phố Đà Nẵng")
    theme_color = Column(String(7), default="#0066CC")
    widget_position = Column(String(20), default="bottom-right")
    is_active = Column(Boolean, default=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Lead form / customer info collection
    lead_form_mode = Column(String(20), default="disabled")  # disabled|skippable|non-skippable
    lead_form_intro = Column(
        Text,
        default="Vui lòng để lại thông tin để chúng tôi hỗ trợ bạn tốt hơn.",
    )
    lead_form_fields = Column(
        JSONB,
        default=lambda: {"name": True, "phone": True, "email": False},
    )
    gdpr_enabled = Column(Boolean, default=False)
    gdpr_text = Column(
        Text,
        default="Tôi đồng ý với chính sách bảo mật và điều khoản sử dụng.",
    )

    # Which platforms this channel is embedded on. Defaults to web only.
    platforms_enabled = Column(
        JSONB,
        default=lambda: {"web": True, "facebook": False, "zalo": False},
    )

    team_links = relationship(
        "ChannelTeam",
        back_populates="channel",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
