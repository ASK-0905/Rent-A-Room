from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Query

from app.services import location_service

router = APIRouter(prefix="/api/locations", tags=["Locations (SerpAPI)"])


@router.get("/search", response_model=List[Dict[str, Any]])
async def search_places(
    q: str = Query(..., min_length=2, description="City, locality, or landmark query"),
    latitude: Optional[float] = Query(default=None, ge=-90, le=90),
    longitude: Optional[float] = Query(default=None, ge=-180, le=180),
):
    """Search Google Maps locations via SerpAPI backend integration."""
    return await location_service.search_locations(q, latitude, longitude)


@router.get("/place-details", response_model=Dict[str, Any])
async def place_details(
    place_id: Optional[str] = Query(default=None),
    data_id: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
):
    """Retrieve place details and coordinates via SerpAPI Google Maps Place Results."""
    return await location_service.get_place_details(
        place_id=place_id,
        data_id=data_id,
        q=q,
    )


@router.get("/geocode", response_model=Dict[str, Any])
async def geocode(
    q: str = Query(..., min_length=2, description="Address or locality to geocode"),
):
    """Geocode a location query into latitude and longitude using SerpAPI."""
    return await location_service.geocode_address(q)
