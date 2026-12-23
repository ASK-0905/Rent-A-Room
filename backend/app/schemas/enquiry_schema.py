from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field


EnquiryStatus = Literal["Pending", "Accepted", "Replied", "Closed"]


class EnquiryCreateRequest(BaseModel):
    room_id: int = Field(..., gt=0)
    message: str = Field(..., min_length=3, max_length=2000)


class EnquiryStatusUpdate(BaseModel):
    enquiry_status: EnquiryStatus


class EnquiryUserSummary(BaseModel):
    user_id: int
    full_name: str
    email: str
    phone_number: str

    model_config = {"from_attributes": True}


class EnquiryRoomSummary(BaseModel):
    room_id: int
    room_title: str
    locality: str
    city: str
    monthly_rent: float

    model_config = {"from_attributes": True}


class EnquiryResponse(BaseModel):
    enquiry_id: int
    room_id: int
    renter_id: int
    owner_id: int
    message: str
    enquiry_status: str
    created_at: Optional[datetime] = None
    room: Optional[EnquiryRoomSummary] = None
    renter: Optional[EnquiryUserSummary] = None
    owner: Optional[EnquiryUserSummary] = None

    model_config = {"from_attributes": True}
