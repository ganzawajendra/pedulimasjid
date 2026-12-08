from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field

RoleType = Literal["takmir", "donatur"]


class UserBase(BaseModel):
    full_name: str = Field(min_length=1)
    email: EmailStr
    phone_number: Optional[str] = None


class UserCreate(UserBase):
    password: str = Field(min_length=1)


class UserSimpleResponse(UserBase):
    """Ringkasan user untuk relasi nested di Mosque/Proposal."""
    user_id: int
    role: RoleType

    model_config = ConfigDict(from_attributes=True)


class UserResponse(UserBase):
    user_id: int
    role: RoleType
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str
