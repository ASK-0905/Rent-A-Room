from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field


PaymentPlan = Literal["token", "full_rent", "deposit"]


class CreateOrderRequest(BaseModel):
    room_id: int = Field(..., gt=0)
    payment_plan: PaymentPlan = "token"
    move_in_date: Optional[date] = None
    notes: Optional[str] = Field(default=None, max_length=500)


class CreateOrderResponse(BaseModel):
    booking_id: int
    razorpay_order_id: str
    razorpay_key_id: str
    amount_paise: int
    amount_inr: float
    currency: str
    room_title: str
    is_test_mode: bool = True
    prefill_name: str
    prefill_email: str
    prefill_contact: str


class VerifyPaymentRequest(BaseModel):
    booking_id: int = Field(..., gt=0)
    razorpay_order_id: str = Field(..., min_length=5, max_length=100)
    razorpay_payment_id: str = Field(..., min_length=5, max_length=100)
    razorpay_signature: str = Field(..., min_length=10, max_length=255)


class PaymentFailureRequest(BaseModel):
    booking_id: int = Field(..., gt=0)
    razorpay_order_id: Optional[str] = Field(default=None, max_length=100)
    reason: Optional[str] = Field(default="Payment cancelled or failed", max_length=300)


class PaymentSummary(BaseModel):
    payment_id: int
    razorpay_order_id: str
    razorpay_payment_id: Optional[str] = None
    amount_paise: int
    currency: str
    payment_status: str
    is_test_mode: bool
    failure_reason: Optional[str] = None
    paid_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class BookingRoomSummary(BaseModel):
    room_id: int
    room_title: str
    locality: str
    city: str
    monthly_rent: float

    model_config = {"from_attributes": True}


class BookingUserSummary(BaseModel):
    user_id: int
    full_name: str
    email: str
    phone_number: str

    model_config = {"from_attributes": True}


class BookingResponse(BaseModel):
    booking_id: int
    room_id: int
    renter_id: int
    owner_id: int
    move_in_date: Optional[date] = None
    advance_amount: float
    currency: str
    booking_status: str
    notes: Optional[str] = None
    created_at: Optional[datetime] = None
    room: Optional[BookingRoomSummary] = None
    renter: Optional[BookingUserSummary] = None
    owner: Optional[BookingUserSummary] = None
    payment: Optional[PaymentSummary] = None

    model_config = {"from_attributes": True}
