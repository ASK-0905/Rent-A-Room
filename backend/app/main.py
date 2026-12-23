import logging
import os
from contextlib import asynccontextmanager
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from jose import JWTError
from sqlalchemy.exc import SQLAlchemyError

from app.database.base import Base
from app.database.connection import check_database_connection, engine
from app.models import booking as booking_models  # noqa: F401 - register ORM models
from app.models import enquiry as enquiry_models  # noqa: F401 - register ORM models
from app.models import room as room_models  # noqa: F401 - register ORM models
from app.models import room_image as room_image_models  # noqa: F401 - register ORM models
from app.models import user as user_models  # noqa: F401 - register ORM models
from app.routes import (
    auth_routes,
    enquiry_routes,
    location_routes,
    payment_routes,
    room_routes,
    user_routes,
)
from app.utils.security import decode_access_token
from app.utils.websocket_manager import ws_manager

load_dotenv()
logger = logging.getLogger(__name__)

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
CORS_ORIGINS_ENV = os.getenv("CORS_ORIGINS", "")
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")


def _get_allowed_origins() -> list[str]:
    origins = [o.strip() for o in FRONTEND_URL.split(",") if o.strip()]
    if CORS_ORIGINS_ENV:
        origins.extend(o.strip() for o in CORS_ORIGINS_ENV.split(",") if o.strip())
    for dev_origin in ("http://localhost:5173", "http://127.0.0.1:5173"):
        if dev_origin not in origins:
            origins.append(dev_origin)
    return origins


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Create database tables on startup when MySQL is reachable."""
    try:
        Base.metadata.create_all(bind=engine)
    except SQLAlchemyError as exc:
        logger.warning("Skipping auto table creation at startup: %s", exc)
    yield


app = FastAPI(
    title="Rent A Room API",
    description="Backend REST API for the Rent A Room full-stack platform.",
    version="1.0.0",
    lifespan=lifespan,
)

# Allow React frontend origin(s) to communicate with FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve any legacy local uploads only if directory exists (new uploads go to Cloudinary)
if os.path.isdir(UPLOAD_DIR):
    app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# Register API routers
app.include_router(auth_routes.router)
app.include_router(user_routes.router)
app.include_router(room_routes.router)
app.include_router(location_routes.router)
app.include_router(enquiry_routes.router)
app.include_router(payment_routes.router)


@app.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: Optional[str] = Query(default=None),
):
    """WebSocket endpoint for real-time enquiry alerts and live availability updates."""
    user_id: Optional[int] = None
    if token:
        try:
            payload = decode_access_token(token)
            if payload.get("sub") is not None:
                user_id = int(payload["sub"])
        except (JWTError, ValueError):
            user_id = None

    await ws_manager.connect(websocket, user_id)
    try:
        while True:
            # Keep connection alive; ignore client heartbeat pings
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, user_id)


@app.get("/", tags=["Health"])
def root():
    return {
        "application": "Rent A Room API",
        "status": "running",
        "docs": "/docs",
    }


@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "backend"}


@app.get("/api/health/db", tags=["Health"])
def database_health_check():
    try:
        check_database_connection()
        return {"status": "ok", "database": "connected"}
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database connection failed: {str(exc)}",
        )


@app.get("/api/health/readiness", tags=["Health"])
def deployment_readiness_check():
    """Verify database connectivity and required service env vars without exposing secrets."""
    db_ok = False
    try:
        db_ok = check_database_connection()
    except SQLAlchemyError:
        db_ok = False

    rzp_id = os.getenv("RAZORPAY_KEY_ID", "").strip()
    rzp_secret = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    cld_name = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
    cld_key = os.getenv("CLOUDINARY_API_KEY", "").strip()
    cld_secret = os.getenv("CLOUDINARY_API_SECRET", "").strip()
    cld_url = os.getenv("CLOUDINARY_URL", "").strip()
    serp_key = os.getenv("SERPAPI_API_KEY", "").strip()

    return {
        "status": "ready" if db_ok else "degraded",
        "database": "connected" if db_ok else "disconnected",
        "integrations": {
            "cloudinary_configured": bool(
                (cld_url and not cld_url.startswith("cloudinary://<"))
                or (
                    cld_name
                    and cld_name != "your_cloudinary_cloud_name"
                    and cld_key
                    and cld_secret
                )
            ),
            "razorpay_test_mode_configured": bool(
                rzp_id.startswith("rzp_test_")
                and rzp_id != "rzp_test_your_key_id_here"
                and rzp_secret
                and rzp_secret != "your_razorpay_test_key_secret_here"
            ),
            "serpapi_configured": bool(
                serp_key and serp_key != "your_serpapi_api_key_here"
            ),
        },
    }
