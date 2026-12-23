import hashlib
import hmac
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Tuple

import httpx
from dotenv import load_dotenv
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.booking import Booking, Payment
from app.models.room import Room
from app.models.user import User
from app.schemas.payment_schema import (
    BookingResponse,
    CreateOrderRequest,
    CreateOrderResponse,
    PaymentFailureRequest,
    VerifyPaymentRequest,
)

load_dotenv()

RAZORPAY_ORDERS_URL = "https://api.razorpay.com/v1/orders"


def _get_razorpay_test_credentials() -> Tuple[str, str]:
    """Load Razorpay credentials and strictly enforce Test Mode keys."""
    key_id = os.getenv("RAZORPAY_KEY_ID", "").strip()
    key_secret = os.getenv("RAZORPAY_KEY_SECRET", "").strip()

    if (
        not key_id
        or not key_secret
        or key_id == "rzp_test_your_key_id_here"
        or key_secret == "your_razorpay_test_key_secret_here"
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Razorpay Test API keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured in backend/.env.",
        )

    if not key_id.startswith("rzp_test_"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only Razorpay Test Mode keys (starting with 'rzp_test_') are permitted.",
        )

    return key_id, key_secret


def compute_advance_amount_inr(room: Room, payment_plan: str) -> float:
    """Calculate the booking advance amount in INR strictly from database room fields."""
    if payment_plan == "full_rent":
        amount = float(room.monthly_rent)
    elif payment_plan == "deposit":
        amount = (
            float(room.security_deposit)
            if room.security_deposit and room.security_deposit > 0
            else float(room.monthly_rent)
        )
    else:
        # 'token' advance: 25% of monthly rent, minimum INR 500
        amount = max(500.0, round(float(room.monthly_rent) * 0.25))

    return round(amount, 2)


async def _create_razorpay_order_remote(
    key_id: str,
    key_secret: str,
    amount_paise: int,
    receipt: str,
    notes: Dict[str, Any],
) -> Dict[str, Any]:
    """Create an order in Razorpay Test Mode via Razorpay Orders REST API."""
    payload = {
        "amount": amount_paise,
        "currency": "INR",
        "receipt": receipt,
        "notes": notes,
    }
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            response = await client.post(
                RAZORPAY_ORDERS_URL,
                json=payload,
                auth=(key_id, key_secret),
            )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Unable to reach Razorpay API: {str(exc)}",
        )

    if response.status_code >= 400:
        err_msg = response.text
        try:
            err_msg = response.json().get("error", {}).get("description", err_msg)
        except Exception:
            pass
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Razorpay order creation failed: {err_msg}",
        )

    return response.json()


def verify_razorpay_signature(
    order_id: str,
    payment_id: str,
    signature: str,
    key_secret: str,
) -> bool:
    """Verify Razorpay Checkout HMAC-SHA256 payment signature in constant time."""
    message = f"{order_id}|{payment_id}".encode("utf-8")
    expected_signature = hmac.new(
        key_secret.encode("utf-8"),
        message,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected_signature, signature)


async def create_booking_order(
    db: Session,
    renter: User,
    payload: CreateOrderRequest,
) -> CreateOrderResponse:
    """Validate room, create Razorpay Test order, and persist Pending booking & payment."""
    key_id, key_secret = _get_razorpay_test_credentials()

    room = db.query(Room).filter(Room.room_id == payload.room_id).first()
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Room with ID {payload.room_id} not found.",
        )

    if room.owner_id == renter.user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Owners cannot pay a booking advance for their own room listing.",
        )

    if room.availability_status != "Available":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This room is not currently available for booking.",
        )

    advance_inr = compute_advance_amount_inr(room, payload.payment_plan)
    amount_paise = int(round(advance_inr * 100))

    booking = Booking(
        room_id=room.room_id,
        renter_id=renter.user_id,
        owner_id=room.owner_id,
        move_in_date=payload.move_in_date,
        advance_amount=advance_inr,
        currency="INR",
        booking_status="Pending",
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(booking)
    db.flush()

    receipt = f"rar_booking_{booking.booking_id}"
    rzp_order = await _create_razorpay_order_remote(
        key_id=key_id,
        key_secret=key_secret,
        amount_paise=amount_paise,
        receipt=receipt,
        notes={
            "booking_id": str(booking.booking_id),
            "room_id": str(room.room_id),
            "renter_id": str(renter.user_id),
            "payment_plan": payload.payment_plan,
        },
    )

    payment = Payment(
        booking_id=booking.booking_id,
        razorpay_order_id=rzp_order["id"],
        amount_paise=amount_paise,
        currency="INR",
        payment_status="Created",
        is_test_mode=True,
    )
    db.add(payment)
    db.commit()
    db.refresh(booking)

    return CreateOrderResponse(
        booking_id=booking.booking_id,
        razorpay_order_id=payment.razorpay_order_id,
        razorpay_key_id=key_id,
        amount_paise=amount_paise,
        amount_inr=advance_inr,
        currency="INR",
        room_title=room.room_title,
        is_test_mode=True,
        prefill_name=renter.full_name,
        prefill_email=renter.email,
        prefill_contact=renter.phone_number,
    )


def verify_and_confirm_booking(
    db: Session,
    renter: User,
    payload: VerifyPaymentRequest,
) -> BookingResponse:
    """Verify Razorpay signature and confirm booking & payment in TiDB."""
    _, key_secret = _get_razorpay_test_credentials()

    booking = (
        db.query(Booking)
        .filter(Booking.booking_id == payload.booking_id)
        .first()
    )
    if not booking or not booking.payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking record not found.",
        )

    if booking.renter_id != renter.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to verify this booking payment.",
        )

    payment = booking.payment
    if payment.razorpay_order_id != payload.razorpay_order_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Order ID mismatch during payment verification.",
        )

    if payment.payment_status == "Paid" and booking.booking_status == "Confirmed":
        return BookingResponse.model_validate(booking)

    is_valid = verify_razorpay_signature(
        order_id=payload.razorpay_order_id,
        payment_id=payload.razorpay_payment_id,
        signature=payload.razorpay_signature,
        key_secret=key_secret,
    )

    if not is_valid:
        payment.payment_status = "Failed"
        payment.failure_reason = "Invalid Razorpay payment signature."
        booking.booking_status = "Failed"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment signature verification failed. Transaction was not confirmed.",
        )

    payment.razorpay_payment_id = payload.razorpay_payment_id
    payment.razorpay_signature = payload.razorpay_signature
    payment.payment_status = "Paid"
    payment.failure_reason = None
    payment.paid_at = datetime.now(timezone.utc)
    booking.booking_status = "Confirmed"

    db.commit()
    db.refresh(booking)
    return BookingResponse.model_validate(booking)


def record_payment_failure(
    db: Session,
    renter: User,
    payload: PaymentFailureRequest,
) -> BookingResponse:
    """Record a failed or cancelled Razorpay Checkout attempt."""
    booking = (
        db.query(Booking)
        .filter(Booking.booking_id == payload.booking_id)
        .first()
    )
    if not booking or not booking.payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking record not found.",
        )

    if booking.renter_id != renter.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update this booking.",
        )

    if booking.payment.payment_status != "Paid":
        booking.payment.payment_status = "Failed"
        booking.payment.failure_reason = (payload.reason or "Payment failed")[:300]
        booking.booking_status = "Failed"
        db.commit()
        db.refresh(booking)

    return BookingResponse.model_validate(booking)


def get_renter_bookings(db: Session, renter: User) -> List[BookingResponse]:
    rows = (
        db.query(Booking)
        .filter(Booking.renter_id == renter.user_id)
        .order_by(Booking.created_at.desc(), Booking.booking_id.desc())
        .all()
    )
    return [BookingResponse.model_validate(row) for row in rows]


def get_owner_bookings(db: Session, owner: User) -> List[BookingResponse]:
    rows = (
        db.query(Booking)
        .filter(Booking.owner_id == owner.user_id)
        .order_by(Booking.created_at.desc(), Booking.booking_id.desc())
        .all()
    )
    return [BookingResponse.model_validate(row) for row in rows]
