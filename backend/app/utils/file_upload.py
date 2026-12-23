import asyncio
import io
import os
import re
import shutil
import uuid
from pathlib import Path
from typing import List, Optional
from urllib.parse import unquote, urlparse

import cloudinary
import cloudinary.uploader
from dotenv import load_dotenv
from fastapi import HTTPException, UploadFile, status

load_dotenv()

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
MAX_IMAGE_SIZE_MB = int(os.getenv("MAX_IMAGE_SIZE_MB", "5"))
MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}

_PLACEHOLDER_VALUES = {
    "",
    "your_cloudinary_cloud_name",
    "your_cloudinary_api_key",
    "your_cloudinary_api_secret",
}


def _configure_cloudinary() -> str:
    """Configure Cloudinary SDK from environment variables and return target folder."""
    cloudinary_url = os.getenv("CLOUDINARY_URL", "").strip()
    cloud_name = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
    api_key = os.getenv("CLOUDINARY_API_KEY", "").strip()
    api_secret = os.getenv("CLOUDINARY_API_SECRET", "").strip()
    folder = os.getenv("CLOUDINARY_FOLDER", "rent_a_room").strip() or "rent_a_room"

    if cloudinary_url and not cloudinary_url.startswith("cloudinary://<"):
        cloudinary.config(cloudinary_url=cloudinary_url, secure=True)
        return folder

    if (
        cloud_name in _PLACEHOLDER_VALUES
        or api_key in _PLACEHOLDER_VALUES
        or api_secret in _PLACEHOLDER_VALUES
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, "
                "CLOUDINARY_API_SECRET) are not configured in backend/.env."
            ),
        )

    cloudinary.config(
        cloud_name=cloud_name,
        api_key=api_key,
        api_secret=api_secret,
        secure=True,
    )
    return folder


def extract_cloudinary_public_id(image_url: str) -> Optional[str]:
    """Extract the Cloudinary public_id from a stored Cloudinary secure_url."""
    if not image_url or "res.cloudinary.com" not in image_url:
        return None

    parsed = urlparse(image_url)
    path = unquote(parsed.path)
    marker = "/upload/"
    if marker not in path:
        return None

    after_upload = path.split(marker, 1)[1]
    # Strip optional version prefix such as v1700000000/
    after_upload = re.sub(r"^v\d+/", "", after_upload)
    if not after_upload:
        return None

    # Remove file extension while keeping folder path
    public_id = os.path.splitext(after_upload)[0]
    return public_id or None


def _upload_bytes_to_cloudinary(
    contents: bytes,
    folder: str,
    public_id: str,
) -> str:
    result = cloudinary.uploader.upload(
        io.BytesIO(contents),
        folder=folder,
        public_id=public_id,
        resource_type="image",
        overwrite=False,
        unique_filename=False,
    )
    secure_url = result.get("secure_url")
    if not secure_url:
        raise RuntimeError("Cloudinary upload did not return a secure_url.")
    return secure_url


async def save_room_image(room_id: int, upload: UploadFile) -> str:
    """
    Validate and upload a room image directly to Cloudinary.
    Returns the Cloudinary HTTPS secure_url for storage in TiDB.
    """
    filename = upload.filename or ""
    ext = Path(filename).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Allowed formats: JPG, JPEG, PNG, WEBP.",
        )

    if upload.content_type and upload.content_type.lower() not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported content type '{upload.content_type}'. Upload a valid image.",
        )

    contents = await upload.read()
    if not contents:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )

    if len(contents) > MAX_IMAGE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Image '{filename}' exceeds the {MAX_IMAGE_SIZE_MB} MB size limit.",
        )

    base_folder = _configure_cloudinary()
    target_folder = f"{base_folder}/rooms/{room_id}"
    public_id = uuid.uuid4().hex

    try:
        return await asyncio.to_thread(
            _upload_bytes_to_cloudinary,
            contents,
            target_folder,
            public_id,
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Cloudinary image upload failed: {str(exc)}",
        )


def delete_stored_image(image_path: str) -> None:
    """Delete a stored room image from Cloudinary (or legacy local path if present)."""
    if not image_path:
        return

    public_id = extract_cloudinary_public_id(image_path)
    if public_id:
        try:
            _configure_cloudinary()
            cloudinary.uploader.destroy(
                public_id,
                resource_type="image",
                invalidate=True,
            )
        except Exception:
            # Avoid blocking DB cleanup if Cloudinary asset was already removed
            pass
        return

    # Legacy fallback cleanup if a pre-migration local /uploads/ path is deleted
    clean_rel = image_path.lstrip("/")
    if clean_rel.startswith("uploads/"):
        clean_rel = clean_rel[len("uploads/"):]
    target = Path(UPLOAD_DIR) / clean_rel
    if target.is_file():
        target.unlink()


def delete_room_upload_folder(
    room_id: int,
    image_paths: Optional[List[str]] = None,
) -> None:
    """Delete all Cloudinary images (and any legacy local folder) for a deleted room."""
    for path in image_paths or []:
        delete_stored_image(path)

    room_dir = Path(UPLOAD_DIR) / "rooms" / str(room_id)
    if room_dir.is_dir():
        shutil.rmtree(room_dir, ignore_errors=True)
