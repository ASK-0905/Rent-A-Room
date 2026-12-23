import os
import time
from typing import Any, Dict, List, Optional, Tuple

import httpx
from dotenv import load_dotenv
from fastapi import HTTPException, status

load_dotenv()

SERPAPI_ENDPOINT = "https://serpapi.com/search.json"
CACHE_TTL_SECONDS = 900  # 15 minutes to avoid unnecessary repeated SerpAPI calls

_location_cache: Dict[str, Tuple[float, Any]] = {}


def _get_serpapi_key() -> str:
    api_key = os.getenv("SERPAPI_API_KEY", "").strip()
    if not api_key or api_key == "your_serpapi_api_key_here":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SERPAPI_API_KEY is not configured in backend/.env.",
        )
    return api_key


def _cache_get(cache_key: str) -> Optional[Any]:
    entry = _location_cache.get(cache_key)
    if not entry:
        return None
    cached_at, data = entry
    if time.time() - cached_at > CACHE_TTL_SECONDS:
        _location_cache.pop(cache_key, None)
        return None
    return data


def _cache_set(cache_key: str, data: Any) -> None:
    _location_cache[cache_key] = (time.time(), data)


async def _call_serpapi(params: Dict[str, Any]) -> Dict[str, Any]:
    api_key = _get_serpapi_key()
    request_params = {
        "engine": "google_maps",
        "api_key": api_key,
        "hl": "en",
        **params,
    }

    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            response = await client.get(SERPAPI_ENDPOINT, params=request_params)
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Unable to reach SerpAPI Google Maps service: {str(exc)}",
        )

    if response.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"SerpAPI returned HTTP {response.status_code}.",
        )

    data = response.json()
    if "error" in data:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"SerpAPI error: {data['error']}",
        )
    return data


def _normalize_place(item: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    gps = item.get("gps_coordinates") or {}
    lat = gps.get("latitude")
    lng = gps.get("longitude")
    if lat is None or lng is None:
        return None

    return {
        "title": item.get("title") or item.get("address") or "Selected Location",
        "address": item.get("address") or "",
        "latitude": float(lat),
        "longitude": float(lng),
        "place_id": item.get("place_id"),
        "data_id": item.get("data_id"),
        "type": item.get("type"),
    }


async def search_locations(
    query: str,
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
) -> List[Dict[str, Any]]:
    """Search places/localities via SerpAPI Google Maps Local Results."""
    clean_q = query.strip()
    if not clean_q:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Location search query 'q' cannot be empty.",
        )

    ll_param = (
        f"@{latitude},{longitude},14z"
        if latitude is not None and longitude is not None
        else None
    )
    cache_key = f"search:{clean_q.lower()}:{ll_param or ''}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    params: Dict[str, Any] = {"q": clean_q, "type": "search"}
    if ll_param:
        params["ll"] = ll_param

    data = await _call_serpapi(params)

    results: List[Dict[str, Any]] = []
    if data.get("place_results"):
        normalized = _normalize_place(data["place_results"])
        if normalized:
            results.append(normalized)

    for item in data.get("local_results", []):
        normalized = _normalize_place(item)
        if normalized:
            results.append(normalized)

    _cache_set(cache_key, results)
    return results


async def get_place_details(
    place_id: Optional[str] = None,
    data_id: Optional[str] = None,
    q: Optional[str] = None,
) -> Dict[str, Any]:
    """Retrieve specific place details via SerpAPI Google Maps Place Results."""
    if not place_id and not data_id and not q:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide 'place_id', 'data_id', or 'q' to fetch place details.",
        )

    cache_key = f"place:{place_id or ''}:{data_id or ''}:{(q or '').lower()}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    params: Dict[str, Any] = {"type": "place"}
    if place_id:
        params["place_id"] = place_id
    elif data_id:
        params["data_id"] = data_id
    else:
        params["q"] = q.strip()

    data = await _call_serpapi(params)
    place = data.get("place_results")
    if not place:
        local = data.get("local_results") or []
        place = local[0] if local else None

    if not place:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No place details found for the given identifier.",
        )

    normalized = _normalize_place(place)
    if not normalized:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Coordinates are unavailable for this place.",
        )

    normalized["rating"] = place.get("rating")
    normalized["phone"] = place.get("phone")
    _cache_set(cache_key, normalized)
    return normalized


async def geocode_address(address: str) -> Dict[str, Any]:
    """Resolve a human-readable address or locality into latitude and longitude."""
    results = await search_locations(address)
    if not results:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Could not geocode '{address}'. Try adding a city or state name.",
        )
    return results[0]
