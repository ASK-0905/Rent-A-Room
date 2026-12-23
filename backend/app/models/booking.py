from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.orm import relationship

from app.database.base import Base


class Booking(Base):
    """Represents a renter's room booking advance reservation."""

    __tablename__ = "bookings"

    booking_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    room_id = Column(
        Integer,
        ForeignKey("rooms.room_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    renter_id = Column(
        Integer,
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    owner_id = Column(
        Integer,
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    move_in_date = Column(Date, nullable=True)
    advance_amount = Column(Float, nullable=False)
    currency = Column(String(10), nullable=False, default="INR")
    booking_status = Column(
        String(30),
        nullable=False,
        default="Pending",
        index=True,
    )  # Pending | Confirmed | Failed | Cancelled
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    room = relationship("Room", lazy="selectin")
    renter = relationship("User", foreign_keys=[renter_id], lazy="selectin")
    owner = relationship("User", foreign_keys=[owner_id], lazy="selectin")
    payment = relationship(
        "Payment",
        back_populates="booking",
        uselist=False,
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class Payment(Base):
    """Stores Razorpay Test Mode order and verified payment records."""

    __tablename__ = "payments"

    payment_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    booking_id = Column(
        Integer,
        ForeignKey("bookings.booking_id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    razorpay_order_id = Column(String(100), unique=True, nullable=False, index=True)
    razorpay_payment_id = Column(String(100), unique=True, nullable=True, index=True)
    razorpay_signature = Column(String(255), nullable=True)
    amount_paise = Column(Integer, nullable=False)
    currency = Column(String(10), nullable=False, default="INR")
    payment_status = Column(
        String(30),
        nullable=False,
        default="Created",
        index=True,
    )  # Created | Paid | Failed
    is_test_mode = Column(Boolean, nullable=False, default=True)
    failure_reason = Column(String(300), nullable=True)
    paid_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, server_default=func.now(), nullable=False)

    booking = relationship("Booking", back_populates="payment")
