from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import relationship

from app.database.base import Base


class Enquiry(Base):
    """Represents a renter enquiry sent to a room owner."""

    __tablename__ = "enquiries"

    enquiry_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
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
    message = Column(Text, nullable=False)
    enquiry_status = Column(
        String(30),
        nullable=False,
        default="Pending",
        index=True,
    )  # Pending | Accepted | Replied | Closed
    created_at = Column(DateTime, server_default=func.now(), nullable=False)

    room = relationship("Room", lazy="selectin")
    renter = relationship("User", foreign_keys=[renter_id], lazy="selectin")
    owner = relationship("User", foreign_keys=[owner_id], lazy="selectin")
