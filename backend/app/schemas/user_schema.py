from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, EmailStr, Field


RoleName = Literal["Renter", "Owner"]


class UserResponse(BaseModel):
    user_id: int
    full_name: str
    email: EmailStr
    phone_number: str
    roles: List[str] = []
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class UserProfileUpdate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    phone_number: str = Field(..., min_length=10, max_length=20)


class RoleAssignRequest(BaseModel):
    role_name: RoleName


class RolesResponse(BaseModel):
    roles: List[str]
