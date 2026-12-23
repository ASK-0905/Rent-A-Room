from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import relationship

from app.database.base import Base


class RoomImage(Base):
    """Stores uploaded image paths associated with a Room."""

    __tablename__ = "room_images"

    image_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    room_id = Column(
        Integer,
        ForeignKey("rooms.room_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    image_path = Column(String(500), nullable=False)
    is_primary = Column(Boolean, nullable=False, default=False)
    uploaded_at = Column(DateTime, server_default=func.now(), nullable=False)

    room = relationship("Room", back_populates="images")
