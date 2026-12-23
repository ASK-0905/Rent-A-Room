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


class Room(Base):
    """Represents a rental room listing created by an Owner."""

    __tablename__ = "rooms"

    room_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    owner_id = Column(
        Integer,
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    room_title = Column(String(180), nullable=False)
    description = Column(Text, nullable=False)
    room_type = Column(String(20), nullable=False)  # Single | Shared
    monthly_rent = Column(Float, nullable=False)
    security_deposit = Column(Float, nullable=False, default=0.0)
    is_negotiable = Column(Boolean, nullable=False, default=False)

    # Facilities
    water_supply = Column(String(20), nullable=False)  # Bad | Good | Best
    electricity = Column(String(20), nullable=False)  # Bad | Good | Best
    furnished_status = Column(String(30), nullable=False)  # Furnished | Unfurnished | Semi-Furnished
    attached_bathroom = Column(Boolean, nullable=False, default=False)
    parking = Column(Boolean, nullable=False, default=False)
    wifi = Column(Boolean, nullable=False, default=False)
    kitchen_available = Column(Boolean, nullable=False, default=False)
    other_facilities = Column(Text, nullable=True)

    # Location
    country = Column(String(80), nullable=False, default="India")
    state = Column(String(100), nullable=False)
    city = Column(String(100), nullable=False, index=True)
    locality = Column(String(150), nullable=False, index=True)
    pincode = Column(String(15), nullable=False)
    address = Column(String(300), nullable=False)
    latitude = Column(Float, nullable=True, index=True)
    longitude = Column(Float, nullable=True, index=True)

    # Availability
    availability_status = Column(
        String(20),
        nullable=False,
        default="Available",
        index=True,
    )  # Available | Rented | Inactive
    available_from = Column(Date, nullable=True)

    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    owner = relationship("User", backref="rooms", lazy="selectin")
    images = relationship(
        "RoomImage",
        back_populates="room",
        cascade="all, delete-orphan",
        order_by="desc(RoomImage.is_primary), RoomImage.image_id",
        lazy="selectin",
    )
