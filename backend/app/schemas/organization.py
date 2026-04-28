"""Pydantic schemas for super-admin organization management endpoints."""
from datetime import datetime
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr


# ---------------------------------------------------------------------------
# Organization CRUD
# ---------------------------------------------------------------------------

class OrganizationCreate(BaseModel):
    name: str
    slug: str
    logo_url: Optional[str] = None
    notes: Optional[str] = None
    # Initial org admin account
    admin_email: EmailStr
    admin_full_name: str


class OrganizationPatch(BaseModel):
    name: Optional[str] = None
    logo_url: Optional[str] = None
    notes: Optional[str] = None


class OrganizationOut(BaseModel):
    id: UUID
    name: str
    slug: str
    logo_url: Optional[str] = None
    notes: Optional[str] = None
    status: str
    deleted_at: Optional[datetime] = None
    created_at: datetime
    # Populated only on detail view
    agents_count: Optional[int] = None
    channels_count: Optional[int] = None
    conversations_count: Optional[int] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Org admin management
# ---------------------------------------------------------------------------

class OrgAdminCreate(BaseModel):
    email: EmailStr
    full_name: str


class AdminBrief(BaseModel):
    email: str
    full_name: str


class AdminOut(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: str
    is_active: bool

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Composite response types (passwords shown once)
# ---------------------------------------------------------------------------

class CreatedAdminInfo(BaseModel):
    email: str
    full_name: str
    temp_password: str


class CreatedOrgResponse(BaseModel):
    org: OrganizationOut
    admin: CreatedAdminInfo


class CreatedAdminResponse(BaseModel):
    admin: AdminBrief
    temp_password: str


# ---------------------------------------------------------------------------
# Impersonate
# ---------------------------------------------------------------------------

class OrganizationBriefOut(BaseModel):
    id: UUID
    name: str
    slug: str
    logo_url: Optional[str] = None
    status: str

    model_config = {"from_attributes": True}


class ImpersonateOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    acting_org: OrganizationBriefOut


# ---------------------------------------------------------------------------
# Dashboard
# ---------------------------------------------------------------------------

class TopOrgEntry(BaseModel):
    org_id: UUID
    name: str
    conversations_count: int


class DashboardStats(BaseModel):
    orgs_count: int
    active_orgs: int
    locked_orgs: int
    agents_total: int
    conversations_total: int
    conversations_30d: int
    top_orgs: List[TopOrgEntry]
