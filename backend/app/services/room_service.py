from math import atan2, cos, radians, sin, sqrt
from typing import List, Optional

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.room import Room
from app.models.room_image import RoomImage
from app.models.user import User
from app.schemas.room_schema import (
    RoomAvailabilityUpdate,
    RoomCreateRequest,
    RoomImageResponse,
    RoomOwnerSummary,
    RoomResponse,
    RoomUpdateRequest,
)
from app.utils.file_upload import (
    delete_room_upload_folder,
    delete_stored_image,
    save_room_image,
)


def calculate_distance_km(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
) -> float:
    """Calculate great-circle distance in kilometres using the Haversine formula."""
    earth_radius_km = 6371.0
    d_lat = radians(lat2 - lat1)
    d_lon = radians(lon2 - lon1)
    a = (
        sin(d_lat / 2) ** 2
        + cos(radians(lat1)) * cos(radians(lat2)) * sin(d_lon / 2) ** 2
    )
    c = 2 * atan2(sqrt(a), sqrt(1 - a))
    return round(earth_radius_km * c, 2)


def serialize_room(
    room: Room,
    distance_km: Optional[float] = None,
    include_owner_contact: bool = True,
) -> RoomResponse:
    """Convert a Room ORM object into a RoomResponse schema with optional contact privacy."""
    images = [
        RoomImageResponse.model_validate(img)
        for img in (room.images or [])
    ]
    primary_img = next((img.image_path for img in images if img.is_primary), None)
    if not primary_img and images:
        primary_img = images[0].image_path

    owner_summary = None
    if room.owner:
        owner_summary = RoomOwnerSummary(
            user_id=room.owner.user_id,
            full_name=room.owner.full_name,
            phone_number=room.owner.phone_number if include_owner_contact else "Login to view",
            email=room.owner.email if include_owner_contact else "Login to view",
        )

    return RoomResponse(
        room_id=room.room_id,
        owner_id=room.owner_id,
        room_title=room.room_title,
        description=room.description,
        room_type=room.room_type,
        monthly_rent=room.monthly_rent,
        security_deposit=room.security_deposit,
        is_negotiable=room.is_negotiable,
        water_supply=room.water_supply,
        electricity=room.electricity,
        furnished_status=room.furnished_status,
        attached_bathroom=room.attached_bathroom,
        parking=room.parking,
        wifi=room.wifi,
        kitchen_available=room.kitchen_available,
        other_facilities=room.other_facilities,
        country=room.country,
        state=room.state,
        city=room.city,
        locality=room.locality,
        pincode=room.pincode,
        address=room.address,
        latitude=room.latitude,
        longitude=room.longitude,
        availability_status=room.availability_status,
        available_from=room.available_from,
        created_at=room.created_at,
        updated_at=room.updated_at,
        primary_image=primary_img,
        images=images,
        owner=owner_summary,
        distance_km=distance_km,
    )


def get_room_or_404(db: Session, room_id: int) -> Room:
    room = db.query(Room).filter(Room.room_id == room_id).first()
    if not room:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Room with ID {room_id} not found.",
        )
    return room


def get_owned_room_or_403(db: Session, room_id: int, owner: User) -> Room:
    room = get_room_or_404(db, room_id)
    if room.owner_id != owner.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to modify or delete this listing.",
        )
    return room


def create_room(db: Session, owner: User, payload: RoomCreateRequest) -> RoomResponse:
    room = Room(
        owner_id=owner.user_id,
        **payload.model_dump(),
    )
    db.add(room)
    db.commit()
    db.refresh(room)
    return serialize_room(room, include_owner_contact=True)


def list_owner_rooms(db: Session, owner: User) -> List[RoomResponse]:
    rooms = (
        db.query(Room)
        .filter(Room.owner_id == owner.user_id)
        .order_by(Room.created_at.desc(), Room.room_id.desc())
        .all()
    )
    return [serialize_room(room, include_owner_contact=True) for room in rooms]


def list_available_rooms(
    db: Session,
    include_owner_contact: bool = False,
) -> List[RoomResponse]:
    rooms = (
        db.query(Room)
        .filter(Room.availability_status == "Available")
        .order_by(Room.created_at.desc(), Room.room_id.desc())
        .all()
    )
    return [
        serialize_room(room, include_owner_contact=include_owner_contact)
        for room in rooms
    ]


def search_rooms(
    db: Session,
    q: Optional[str] = None,
    city: Optional[str] = None,
    locality: Optional[str] = None,
    min_rent: Optional[float] = None,
    max_rent: Optional[float] = None,
    room_type: Optional[str] = None,
    furnished: Optional[str] = None,
    negotiable: Optional[bool] = None,
    water_supply: Optional[str] = None,
    electricity: Optional[str] = None,
    parking: Optional[bool] = None,
    attached_bathroom: Optional[bool] = None,
    availability: str = "Available",
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
    radius: Optional[float] = None,
    sort_by: str = "recently_added",
    include_owner_contact: bool = False,
) -> List[RoomResponse]:
    """Filter, compute geographical distance, and sort available room listings."""
    query = db.query(Room).filter(Room.availability_status == "Available")

    if q and q.strip():
        pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Room.room_title.ilike(pattern),
                Room.city.ilike(pattern),
                Room.locality.ilike(pattern),
                Room.address.ilike(pattern),
                Room.state.ilike(pattern),
            )
        )

    if city and city.strip():
        query = query.filter(Room.city.ilike(f"%{city.strip()}%"))
    if locality and locality.strip():
        query = query.filter(Room.locality.ilike(f"%{locality.strip()}%"))
    if min_rent is not None:
        query = query.filter(Room.monthly_rent >= min_rent)
    if max_rent is not None:
        query = query.filter(Room.monthly_rent <= max_rent)
    if room_type:
        query = query.filter(Room.room_type == room_type)
    if furnished:
        query = query.filter(Room.furnished_status == furnished)
    if negotiable is not None:
        query = query.filter(Room.is_negotiable == negotiable)
    if water_supply:
        query = query.filter(Room.water_supply == water_supply)
    if electricity:
        query = query.filter(Room.electricity == electricity)
    if parking is not None:
        query = query.filter(Room.parking == parking)
    if attached_bathroom is not None:
        query = query.filter(Room.attached_bathroom == attached_bathroom)

    rooms = query.all()
    has_coords = latitude is not None and longitude is not None

    results: List[RoomResponse] = []
    for room in rooms:
        dist = None
        if has_coords and room.latitude is not None and room.longitude is not None:
            dist = calculate_distance_km(
                latitude, longitude, room.latitude, room.longitude
            )
            if radius is not None and dist > radius:
                continue
        elif has_coords and radius is not None:
            # Exclude listings without coordinates when strict radius filtering is active
            continue

        results.append(
            serialize_room(
                room,
                distance_km=dist,
                include_owner_contact=include_owner_contact,
            )
        )

    if sort_by == "nearest" and has_coords:
        results.sort(
            key=lambda r: (
                r.distance_km is None,
                r.distance_km if r.distance_km is not None else float("inf"),
            )
        )
    elif sort_by == "lowest_rent":
        results.sort(key=lambda r: r.monthly_rent)
    elif sort_by == "highest_rent":
        results.sort(key=lambda r: r.monthly_rent, reverse=True)
    else:
        results.sort(key=lambda r: (r.room_id), reverse=True)

    return results


def update_room(
    db: Session,
    room_id: int,
    owner: User,
    payload: RoomUpdateRequest,
) -> RoomResponse:
    room = get_owned_room_or_403(db, room_id, owner)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(room, field, value)
    db.commit()
    db.refresh(room)
    return serialize_room(room, include_owner_contact=True)


def update_room_availability(
    db: Session,
    room_id: int,
    owner: User,
    payload: RoomAvailabilityUpdate,
) -> RoomResponse:
    room = get_owned_room_or_403(db, room_id, owner)
    room.availability_status = payload.availability_status
    db.commit()
    db.refresh(room)
    return serialize_room(room, include_owner_contact=True)


def delete_room(db: Session, room_id: int, owner: User) -> dict:
    room = get_owned_room_or_403(db, room_id, owner)
    image_paths = [img.image_path for img in (room.images or [])]
    db.delete(room)
    db.commit()
    delete_room_upload_folder(room_id, image_paths)
    return {"message": f"Room {room_id} deleted successfully."}


async def add_room_images(
    db: Session,
    room_id: int,
    owner: User,
    files: List[UploadFile],
    primary_index: Optional[int] = None,
) -> List[RoomImageResponse]:
    room = get_owned_room_or_403(db, room_id, owner)
    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide at least one image file.",
        )

    has_existing_primary = any(img.is_primary for img in (room.images or []))
    created_images: List[RoomImage] = []

    if primary_index is not None and 0 <= primary_index < len(files) and room.images:
        for existing in room.images:
            existing.is_primary = False

    for idx, upload in enumerate(files):
        image_path = await save_room_image(room_id, upload)
        make_primary = False
        if primary_index is not None and 0 <= primary_index < len(files):
            make_primary = idx == primary_index
        elif not has_existing_primary and idx == 0:
            make_primary = True
            has_existing_primary = True

        img = RoomImage(
            room_id=room_id,
            image_path=image_path,
            is_primary=make_primary,
        )
        db.add(img)
        created_images.append(img)

    db.commit()
    for img in created_images:
        db.refresh(img)

    return [RoomImageResponse.model_validate(img) for img in created_images]


def set_primary_room_image(
    db: Session,
    room_id: int,
    image_id: int,
    owner: User,
) -> RoomResponse:
    room = get_owned_room_or_403(db, room_id, owner)
    target = next((img for img in room.images if img.image_id == image_id), None)
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room image not found.",
        )

    for img in room.images:
        img.is_primary = img.image_id == image_id
    db.commit()
    db.refresh(room)
    return serialize_room(room, include_owner_contact=True)


def delete_room_image(
    db: Session,
    room_id: int,
    image_id: int,
    owner: User,
) -> dict:
    room = get_owned_room_or_403(db, room_id, owner)
    target = (
        db.query(RoomImage)
        .filter(RoomImage.image_id == image_id, RoomImage.room_id == room_id)
        .first()
    )
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room image not found.",
        )

    was_primary = target.is_primary
    stored_path = target.image_path
    db.delete(target)
    db.commit()
    delete_stored_image(stored_path)

    if was_primary:
        db.refresh(room)
        if room.images:
            room.images[0].is_primary = True
            db.commit()

    return {"message": f"Image {image_id} deleted successfully."}
