from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.enquiry_schema import (
    EnquiryCreateRequest,
    EnquiryResponse,
    EnquiryStatusUpdate,
)
from app.services import enquiry_service
from app.utils.websocket_manager import ws_manager

router = APIRouter(prefix="/api/enquiries", tags=["Enquiries"])


@router.post("", response_model=EnquiryResponse, status_code=status.HTTP_201_CREATED)
async def send_enquiry(
    payload: EnquiryCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Send an enquiry for a room and notify the room owner in real time."""
    created = enquiry_service.create_enquiry(db, current_user, payload)

    await ws_manager.send_to_user(
        created.owner_id,
        {
            "type": "new_enquiry",
            "title": "New Room Enquiry",
            "message": f"{current_user.full_name} enquired about {created.room.room_title if created.room else 'your room'}.",
            "enquiry_id": created.enquiry_id,
            "room_id": created.room_id,
        },
    )
    return created


@router.get("/received", response_model=List[EnquiryResponse])
def list_received_enquiries(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List enquiries received by the authenticated owner."""
    return enquiry_service.get_received_enquiries(db, current_user)


@router.get("/sent", response_model=List[EnquiryResponse])
def list_sent_enquiries(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List enquiries sent by the authenticated renter."""
    return enquiry_service.get_sent_enquiries(db, current_user)


@router.patch("/{enquiry_id}", response_model=EnquiryResponse)
async def update_enquiry(
    enquiry_id: int,
    payload: EnquiryStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update enquiry status and notify the renter in real time."""
    updated = enquiry_service.update_enquiry_status(
        db, enquiry_id, current_user, payload
    )

    await ws_manager.send_to_user(
        updated.renter_id,
        {
            "type": "enquiry_updated",
            "title": "Enquiry Status Updated",
            "message": f"Your enquiry for {updated.room.room_title if updated.room else 'room'} is now {updated.enquiry_status}.",
            "enquiry_id": updated.enquiry_id,
            "room_id": updated.room_id,
            "enquiry_status": updated.enquiry_status,
        },
    )
    return updated
