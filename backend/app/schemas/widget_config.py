from uuid import UUID
from typing import Any

from pydantic import BaseModel, StrictBool


class LeadFormFields(BaseModel):
    """Toggle map for lead form fields. Rejects unknown keys via extra='forbid'."""
    name: StrictBool = True
    phone: StrictBool = True
    email: StrictBool = False

    model_config = {"extra": "forbid"}


class WidgetConfigResponse(BaseModel):
    """Full config response including id and channel_name."""
    id: UUID
    channel_name: str
    welcome_message: str
    suggested_questions: list[str]
    header_title: str
    header_subtitle: str
    theme_color: str
    widget_position: str
    is_active: bool
    lead_form_mode: str
    lead_form_intro: str
    lead_form_fields: dict[str, Any]
    gdpr_enabled: bool
    gdpr_text: str

    model_config = {"from_attributes": True}


class WidgetConfigPublicResponse(BaseModel):
    """Public response for widget — includes lead form config so widget can enforce it."""
    id: UUID
    welcome_message: str
    suggested_questions: list[str]
    header_title: str
    header_subtitle: str
    theme_color: str
    widget_position: str
    lead_form_mode: str
    lead_form_intro: str
    lead_form_fields: dict[str, Any]
    gdpr_enabled: bool
    gdpr_text: str

    model_config = {"from_attributes": True}


class WidgetConfigCreate(BaseModel):
    channel_name: str = "Kênh mới"
    welcome_message: str = "Xin chào! Tôi có thể giúp gì cho bạn?"
    suggested_questions: list[str] = []
    header_title: str = "Tư vấn TTHC"
    header_subtitle: str = "Hỗ trợ 24/7"
    theme_color: str = "#7C3AED"
    widget_position: str = "bottom-right"
    lead_form_mode: str = "disabled"
    lead_form_intro: str = "Vui lòng để lại thông tin để chúng tôi hỗ trợ bạn tốt hơn."
    lead_form_fields: LeadFormFields = LeadFormFields()
    gdpr_enabled: bool = False
    gdpr_text: str = "Tôi đồng ý với chính sách bảo mật và điều khoản sử dụng."


class WidgetConfigUpdate(BaseModel):
    channel_name: str | None = None
    welcome_message: str | None = None
    suggested_questions: list[str] | None = None
    header_title: str | None = None
    header_subtitle: str | None = None
    theme_color: str | None = None
    widget_position: str | None = None
    is_active: bool | None = None
    lead_form_mode: str | None = None
    lead_form_intro: str | None = None
    lead_form_fields: LeadFormFields | None = None
    gdpr_enabled: bool | None = None
    gdpr_text: str | None = None
