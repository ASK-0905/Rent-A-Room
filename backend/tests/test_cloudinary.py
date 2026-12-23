import io
import os
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from starlette.datastructures import Headers, UploadFile

from app.utils.file_upload import (
    MAX_IMAGE_SIZE_BYTES,
    extract_cloudinary_public_id,
    save_room_image,
)


class TestCloudinaryStorage(unittest.IsolatedAsyncioTestCase):
    def test_01_extract_public_id_from_cloudinary_url(self):
        url = "https://res.cloudinary.com/demo/image/upload/v1734981234/rent_a_room/rooms/42/abc123def.jpg"
        self.assertEqual(
            extract_cloudinary_public_id(url),
            "rent_a_room/rooms/42/abc123def",
        )
        self.assertIsNone(extract_cloudinary_public_id("/uploads/rooms/1/local.jpg"))

    async def test_02_missing_cloudinary_credentials_returns_503(self):
        upload = UploadFile(
            file=io.BytesIO(b"image-bytes"),
            filename="room.jpg",
            headers=Headers({"content-type": "image/jpeg"}),
        )
        with patch.dict(
            os.environ,
            {
                "CLOUDINARY_URL": "",
                "CLOUDINARY_CLOUD_NAME": "your_cloudinary_cloud_name",
                "CLOUDINARY_API_KEY": "",
                "CLOUDINARY_API_SECRET": "",
            },
            clear=False,
        ):
            with self.assertRaises(HTTPException) as ctx:
                await save_room_image(1, upload)
            self.assertEqual(ctx.exception.status_code, 503)

    async def test_03_oversized_image_rejected(self):
        oversized = b"x" * (MAX_IMAGE_SIZE_BYTES + 10)
        upload = UploadFile(
            file=io.BytesIO(oversized),
            filename="huge.png",
            headers=Headers({"content-type": "image/png"}),
        )
        with self.assertRaises(HTTPException) as ctx:
            await save_room_image(1, upload)
        self.assertEqual(ctx.exception.status_code, 400)


if __name__ == "__main__":
    unittest.main()
