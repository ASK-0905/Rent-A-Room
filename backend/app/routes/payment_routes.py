from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.payment_schema import (
    BookingResponse,
    CreateOrderRequest,
    CreateOrderResponse,
    PaymentFailureRequest,
    VerifyPaymentRequest,
)
from app.services import payment_service
from app.utils.websocket_manager import ws_manager

router = APIRouter(prefix="/api/payments", tags=["Payments & Bookings (Razorpay Test Mode)"])


@router.post(
    "/create-order",
    response_model=CreateOrderResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_order(
    payload: CreateOrderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a Razorpay Test Mode order and pending booking record."""
    return await payment_service.create_booking_order(db, current_user, payload)


@router.post("/verify", response_model=BookingResponse)
async def verify_payment(
    payload: VerifyPaymentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Verify Razorpay payment signature and confirm booking in TiDB."""
    confirmed = payment_service.verify_and_confirm_booking(db, current_user, payload)

    await ws_manager.send_to_user(
        confirmed.owner_id,
        {
            "type": "booking_confirmed",
            "title": "Booking Advance Received (Test Mode)",
            "message": (
                f"{current_user.full_name} paid ₹{int(confirmed.advance_amount)} "
                f"advance for {confirmed.room.room_title if confirmed.room else 'your room'}."
            ),
            "booking_id": confirmed.booking_id,
            "room_id": confirmed.room_id,
        },
    )
    return confirmed


@router.post("/failure", response_model=BookingResponse)
def report_failure(
    payload: PaymentFailureRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Record a failed or cancelled Razorpay Test Mode checkout attempt."""
    return payment_service.record_payment_failure(db, current_user, payload)


@router.get("/my-bookings", response_model=List[BookingResponse])
def my_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List all booking advance payments made by the authenticated renter."""
    return payment_service.get_renter_bookings(db, current_user)


@router.get("/received-bookings", response_model=List[BookingResponse])
def received_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List all booking advance payments received for the authenticated owner's rooms."""
    return payment_service.get_owner_bookings(db, current_user)
