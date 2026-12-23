from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_optional_current_user, require_role
from app.models.user import User
from app.schemas.auth_schema import MessageResponse
from app.schemas.room_schema import (
    RoomAvailabilityUpdate,
    RoomCreateRequest,
    RoomImageResponse,
    RoomResponse,
    RoomUpdateRequest,
)
from app.services import room_service
from app.utils.websocket_manager import ws_manager

router = APIRouter(prefix="/api/rooms", tags=["Rooms"])


@router.post("", response_model=RoomResponse, status_code=status.HTTP_201_CREATED)
async def create_room(
    payload: RoomCreateRequest,
    current_user: User = Depends(require_role("Owner")),
    db: Session = Depends(get_db),
):
    """Create a new rental room listing (Owner only)."""
    created = room_service.create_room(db, current_user, payload)
    await ws_manager.broadcast(
        {
            "type": "room_availability_updated",
            "action": "created",
            "room_id": created.room_id,
            "availability_status": created.availability_status,
            "message": f"New room listed: {created.room_title} in {created.locality}.",
        }
    )
    return created


@router.get("/my-listings", response_model=List[RoomResponse])
def get_my_listings(
    current_user: User = Depends(require_role("Owner")),
    db: Session = Depends(get_db),
):
    """Return all room listings owned by the authenticated Owner."""
    return room_service.list_owner_rooms(db, current_user)


@router.get("/search", response_model=List[RoomResponse])
def search_rooms(
    q: Optional[str] = Query(default=None),
    city: Optional[str] = Query(default=None),
    locality: Optional[str] = Query(default=None),
    min_rent: Optional[float] = Query(default=None, ge=0),
    max_rent: Optional[float] = Query(default=None, ge=0),
    room_type: Optional[str] = Query(default=None),
    furnished: Optional[str] = Query(default=None),
    negotiable: Optional[bool] = Query(default=None),
    water_supply: Optional[str] = Query(default=None),
    electricity: Optional[str] = Query(default=None),
    parking: Optional[bool] = Query(default=None),
    attached_bathroom: Optional[bool] = Query(default=None),
    availability: str = Query(default="Available"),
    latitude: Optional[float] = Query(default=None, ge=-90, le=90),
    longitude: Optional[float] = Query(default=None, ge=-180, le=180),
    radius: Optional[float] = Query(default=None, gt=0),
    sort_by: str = Query(default="recently_added"),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """Search, filter, and sort available rooms with optional distance calculation."""
    return room_service.search_rooms(
        db=db,
        q=q,
        city=city,
        locality=locality,
        min_rent=min_rent,
        max_rent=max_rent,
        room_type=room_type,
        furnished=furnished,
        negotiable=negotiable,
        water_supply=water_supply,
        electricity=electricity,
        parking=parking,
        attached_bathroom=attached_bathroom,
        availability=availability,
        latitude=latitude,
        longitude=longitude,
        radius=radius,
        sort_by=sort_by,
        include_owner_contact=current_user is not None,
    )


@router.get("/nearby", response_model=List[RoomResponse])
def get_nearby_rooms(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
    radius: float = Query(default=25.0, gt=0),
    min_rent: Optional[float] = Query(default=None, ge=0),
    max_rent: Optional[float] = Query(default=None, ge=0),
    room_type: Optional[str] = Query(default=None),
    furnished: Optional[str] = Query(default=None),
    negotiable: Optional[bool] = Query(default=None),
    water_supply: Optional[str] = Query(default=None),
    electricity: Optional[str] = Query(default=None),
    parking: Optional[bool] = Query(default=None),
    attached_bathroom: Optional[bool] = Query(default=None),
    sort_by: str = Query(default="nearest"),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """Discover available rooms within a given radius (km) sorted by nearest distance."""
    return room_service.search_rooms(
        db=db,
        min_rent=min_rent,
        max_rent=max_rent,
        room_type=room_type,
        furnished=furnished,
        negotiable=negotiable,
        water_supply=water_supply,
        electricity=electricity,
        parking=parking,
        attached_bathroom=attached_bathroom,
        availability="Available",
        latitude=latitude,
        longitude=longitude,
        radius=radius,
        sort_by=sort_by,
        include_owner_contact=current_user is not None,
    )


@router.get("", response_model=List[RoomResponse])
def get_rooms(
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """List all currently available rooms."""
    return room_service.list_available_rooms(
        db,
        include_owner_contact=current_user is not None,
    )


@router.get("/{room_id}", response_model=RoomResponse)
def get_room_details(
    room_id: int,
    latitude: Optional[float] = Query(default=None, ge=-90, le=90),
    longitude: Optional[float] = Query(default=None, ge=-180, le=180),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve complete details for a specific room by ID (with optional distance)."""
    room = room_service.get_room_or_404(db, room_id)
    dist = None
    if (
        latitude is not None
        and longitude is not None
        and room.latitude is not None
        and room.longitude is not None
    ):
        dist = room_service.calculate_distance_km(
            latitude, longitude, room.latitude, room.longitude
        )
    return room_service.serialize_room(
        room,
        distance_km=dist,
        include_owner_contact=current_user is not None,
    )


@router.put("/{room_id}", response_model=RoomResponse)
def update_room(
    room_id: int,
    payload: RoomUpdateRequest,
    current_user: User = Depends(require_role("Owner")),
    db: Session = Depends(get_db),
):
    """Update a room listing (Owner of that listing only)."""
    return room_service.update_room(db, room_id, current_user, payload)


@router.patch("/{room_id}/availability", response_model=RoomResponse)
async def update_availability(
    room_id: int,
    payload: RoomAvailabilityUpdate,
    current_user: User = Depends(require_role("Owner")),
    db: Session = Depends(get_db),
):
    """Update availability status ('Available', 'Rented', or 'Inactive')."""
    updated = room_service.update_room_availability(db, room_id, current_user, payload)
    await ws_manager.broadcast(
        {
            "type": "room_availability_updated",
            "action": "status_changed",
            "room_id": updated.room_id,
            "availability_status": updated.availability_status,
            "message": f"{updated.room_title} is now {updated.availability_status}.",
        }
    )
    return updated


@router.delete("/{room_id}", response_model=MessageResponse)
async def delete_room(
    room_id: int,
    current_user: User = Depends(require_role("Owner")),
    db: Session = Depends(get_db),
):
    """Delete a room listing and its uploaded images (Owner only)."""
    result = room_service.delete_room(db, room_id, current_user)
    await ws_manager.broadcast(
        {
            "type": "room_availability_updated",
            "action": "deleted",
            "room_id": room_id,
            "availability_status": "Deleted",
        }
    )
    return result


@router.post(
    "/{room_id}/images",
    response_model=List[RoomImageResponse],
    status_code=status.HTTP_201_CREATED,
)
async def upload_room_images(
    room_id: int,
    files: List[UploadFile] = File(...),
    primary_index: Optional[int] = Form(default=None),
    current_user: User = Depends(require_role("Owner")),
    db: Session = Depends(get_db),
):
    """Upload one or more photographs for a room listing."""
    return await room_service.add_room_images(
        db, room_id, current_user, files, primary_index
    )


@router.patch("/{room_id}/images/{image_id}/primary", response_model=RoomResponse)
def set_primary_image(
    room_id: int,
    image_id: int,
    current_user: User = Depends(require_role("Owner")),
    db: Session = Depends(get_db),
):
    """Mark an uploaded room photograph as the primary display image."""
    return room_service.set_primary_room_image(db, room_id, image_id, current_user)


@router.delete("/{room_id}/images/{image_id}", response_model=MessageResponse)
def delete_room_image(
    room_id: int,
    image_id: int,
    current_user: User = Depends(require_role("Owner")),
    db: Session = Depends(get_db),
):
    """Delete a specific photograph from a room listing."""
    return room_service.delete_room_image(db, room_id, image_id, current_user)
