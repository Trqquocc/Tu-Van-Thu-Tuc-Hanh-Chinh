"""Pydantic schemas for agent admin operations."""

from pydantic import BaseModel


class AgentCreateRequest(BaseModel):
    email: str
    password: str
    full_name: str
    role: str = "agent"  # 'agent' | 'admin'


class AgentRoleUpdateRequest(BaseModel):
    role: str  # 'agent' | 'admin'


class AgentResetPasswordRequest(BaseModel):
    new_password: str
