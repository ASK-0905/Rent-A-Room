from typing import List

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.enquiry import Enquiry
from app.models.room import Room
from app.models.user import User
from app.schemas.enquiry_schema import (
    EnquiryCreateRequest,
    EnquiryResponse,
    EnquiryStatusUpdate,
)


def create_enquiry(
    db: Session,
    renter: User,
    payload: EnquiryCreateRequest,
) -> EnquiryResponse:
    """Create a persistent enquiry from a renter to a room's owner."""
    room = db.query(Room).filter(Room.room_id == payload.room_id).first()
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Room with ID {payload.room_id} not found.",
        )

    if room.owner_id == renter.user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot send an enquiry for your own listing.",
        )

    if room.availability_status != "Available":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This room is no longer available for enquiries.",
        )

    enquiry = Enquiry(
        room_id=room.room_id,
        renter_id=renter.user_id,
        owner_id=room.owner_id,
        message=payload.message.strip(),
        enquiry_status="Pending",
    )
    db.add(enquiry)
    db.commit()
    db.refresh(enquiry)
    return EnquiryResponse.model_validate(enquiry)


def get_received_enquiries(db: Session, owner: User) -> List[EnquiryResponse]:
    """Return all enquiries received by the authenticated owner."""
    rows = (
        db.query(Enquiry)
        .filter(Enquiry.owner_id == owner.user_id)
        .order_by(Enquiry.created_at.desc(), Enquiry.enquiry_id.desc())
        .all()
    )
    return [EnquiryResponse.model_validate(row) for row in rows]


def get_sent_enquiries(db: Session, renter: User) -> List[EnquiryResponse]:
    """Return all enquiries sent by the authenticated renter."""
    rows = (
        db.query(Enquiry)
        .filter(Enquiry.renter_id == renter.user_id)
        .order_by(Enquiry.created_at.desc(), Enquiry.enquiry_id.desc())
        .all()
    )
    return [EnquiryResponse.model_validate(row) for row in rows]


def update_enquiry_status(
    db: Session,
    enquiry_id: int,
    owner: User,
    payload: EnquiryStatusUpdate,
) -> EnquiryResponse:
    """Allow the room owner to update an enquiry's status."""
    enquiry = db.query(Enquiry).filter(Enquiry.enquiry_id == enquiry_id).first()
    if not enquiry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Enquiry with ID {enquiry_id} not found.",
        )

    if enquiry.owner_id != owner.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update this enquiry.",
        )

    enquiry.enquiry_status = payload.enquiry_status
    db.commit()
    db.refresh(enquiry)
    return EnquiryResponse.model_validate(enquiry)
