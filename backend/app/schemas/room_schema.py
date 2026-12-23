from datetime import date, datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


RoomType = Literal["Single", "Shared"]
QualityLevel = Literal["Bad", "Good", "Best"]
FurnishedStatus = Literal["Furnished", "Unfurnished", "Semi-Furnished"]
AvailabilityStatus = Literal["Available", "Rented", "Inactive"]


class RoomImageResponse(BaseModel):
    image_id: int
    room_id: int
    image_path: str
    is_primary: bool
    uploaded_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class RoomOwnerSummary(BaseModel):
    user_id: int
    full_name: str
    phone_number: str
    email: str

    model_config = {"from_attributes": True}


class RoomBase(BaseModel):
    room_title: str = Field(..., min_length=3, max_length=180)
    description: str = Field(..., min_length=10, max_length=3000)
    room_type: RoomType
    monthly_rent: float = Field(..., gt=0)
    security_deposit: float = Field(default=0.0, ge=0)
    is_negotiable: bool = False

    water_supply: QualityLevel
    electricity: QualityLevel
    furnished_status: FurnishedStatus
    attached_bathroom: bool = False
    parking: bool = False
    wifi: bool = False
    kitchen_available: bool = False
    other_facilities: Optional[str] = Field(default=None, max_length=1000)

    country: str = Field(default="India", min_length=2, max_length=80)
    state: str = Field(..., min_length=2, max_length=100)
    city: str = Field(..., min_length=2, max_length=100)
    locality: str = Field(..., min_length=2, max_length=150)
    pincode: str = Field(..., min_length=4, max_length=15)
    address: str = Field(..., min_length=5, max_length=300)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)

    available_from: Optional[date] = None


class RoomCreateRequest(RoomBase):
    availability_status: AvailabilityStatus = "Available"


class RoomUpdateRequest(BaseModel):
    room_title: Optional[str] = Field(default=None, min_length=3, max_length=180)
    description: Optional[str] = Field(default=None, min_length=10, max_length=3000)
    room_type: Optional[RoomType] = None
    monthly_rent: Optional[float] = Field(default=None, gt=0)
    security_deposit: Optional[float] = Field(default=None, ge=0)
    is_negotiable: Optional[bool] = None

    water_supply: Optional[QualityLevel] = None
    electricity: Optional[QualityLevel] = None
    furnished_status: Optional[FurnishedStatus] = None
    attached_bathroom: Optional[bool] = None
    parking: Optional[bool] = None
    wifi: Optional[bool] = None
    kitchen_available: Optional[bool] = None
    other_facilities: Optional[str] = Field(default=None, max_length=1000)

    country: Optional[str] = Field(default=None, min_length=2, max_length=80)
    state: Optional[str] = Field(default=None, min_length=2, max_length=100)
    city: Optional[str] = Field(default=None, min_length=2, max_length=100)
    locality: Optional[str] = Field(default=None, min_length=2, max_length=150)
    pincode: Optional[str] = Field(default=None, min_length=4, max_length=15)
    address: Optional[str] = Field(default=None, min_length=5, max_length=300)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)

    availability_status: Optional[AvailabilityStatus] = None
    available_from: Optional[date] = None


class RoomAvailabilityUpdate(BaseModel):
    availability_status: AvailabilityStatus


class RoomResponse(BaseModel):
    room_id: int
    owner_id: int
    room_title: str
    description: str
    room_type: str
    monthly_rent: float
    security_deposit: float
    is_negotiable: bool
    water_supply: str
    electricity: str
    furnished_status: str
    attached_bathroom: bool
    parking: bool
    wifi: bool
    kitchen_available: bool
    other_facilities: Optional[str] = None
    country: str
    state: str
    city: str
    locality: str
    pincode: str
    address: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    availability_status: str
    available_from: Optional[date] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    primary_image: Optional[str] = None
    images: List[RoomImageResponse] = []
    owner: Optional[RoomOwnerSummary] = None
    distance_km: Optional[float] = None

    model_config = {"from_attributes": True}
