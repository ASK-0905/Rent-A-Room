import io
import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.database.connection import get_db
from app.main import app


class TestOwnerRoomManagement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        cls.TestingSessionLocal = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=cls.engine,
        )
        Base.metadata.create_all(bind=cls.engine)

        def override_get_db():
            db = cls.TestingSessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        cls.client = TestClient(app)

        # Create Owner 1
        r1 = cls.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Owner One",
                "email": "owner1@example.com",
                "phone_number": "9876543210",
                "password": "password123",
                "confirm_password": "password123",
            },
        )
        cls.owner1_headers = {"Authorization": f"Bearer {r1.json()['access_token']}"}
        cls.client.post("/api/users/roles", headers=cls.owner1_headers, json={"role_name": "Owner"})

        # Create Owner 2
        r2 = cls.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Owner Two",
                "email": "owner2@example.com",
                "phone_number": "9876543219",
                "password": "password123",
                "confirm_password": "password123",
            },
        )
        cls.owner2_headers = {"Authorization": f"Bearer {r2.json()['access_token']}"}
        cls.client.post("/api/users/roles", headers=cls.owner2_headers, json={"role_name": "Owner"})

        # Create Renter-only user
        r3 = cls.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Renter Only",
                "email": "renteronly@example.com",
                "phone_number": "9876543299",
                "password": "password123",
                "confirm_password": "password123",
            },
        )
        cls.renter_headers = {"Authorization": f"Bearer {r3.json()['access_token']}"}
        cls.client.post("/api/users/roles", headers=cls.renter_headers, json={"role_name": "Renter"})

    @classmethod
    def tearDownClass(cls):
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=cls.engine)

    def _sample_room_payload(self):
        return {
            "room_title": "Sunny Single Room Near Metro",
            "description": "Clean ventilated room with attached bath and power backup.",
            "room_type": "Single",
            "monthly_rent": 11500,
            "security_deposit": 20000,
            "is_negotiable": True,
            "water_supply": "Best",
            "electricity": "Good",
            "furnished_status": "Furnished",
            "attached_bathroom": True,
            "parking": True,
            "wifi": True,
            "kitchen_available": False,
            "other_facilities": "Geyser, Wardrobe",
            "country": "India",
            "state": "Telangana",
            "city": "Hyderabad",
            "locality": "Madhapur",
            "pincode": "500081",
            "address": "Plot 12, Ayyappa Society, Madhapur",
            "latitude": 17.4486,
            "longitude": 78.3908,
        }

    def test_01_renter_cannot_create_room(self):
        res = self.client.post(
            "/api/rooms",
            headers=self.renter_headers,
            json=self._sample_room_payload(),
        )
        self.assertEqual(res.status_code, 403)

    def test_02_owner_crud_cloudinary_images_and_ownership(self):
        # Create room
        create_res = self.client.post(
            "/api/rooms",
            headers=self.owner1_headers,
            json=self._sample_room_payload(),
        )
        self.assertEqual(create_res.status_code, 201)
        room_id = create_res.json()["room_id"]

        # List my listings
        my_res = self.client.get("/api/rooms/my-listings", headers=self.owner1_headers)
        self.assertEqual(my_res.status_code, 200)
        self.assertEqual(len(my_res.json()), 1)

        cloudinary_env = {
            "CLOUDINARY_CLOUD_NAME": "demo_cloud",
            "CLOUDINARY_API_KEY": "1234567890",
            "CLOUDINARY_API_SECRET": "secret_xyz",
            "CLOUDINARY_FOLDER": "rent_a_room",
        }

        upload_counter = {"n": 0}

        def fake_cloudinary_upload(_file_obj, folder, public_id, **_kwargs):
            upload_counter["n"] += 1
            return {
                "secure_url": f"https://res.cloudinary.com/demo_cloud/image/upload/v170000000{upload_counter['n']}/{folder}/{public_id}.jpg"
            }

        with patch.dict(os.environ, cloudinary_env):
            with patch(
                "app.utils.file_upload.cloudinary.uploader.upload",
                side_effect=fake_cloudinary_upload,
            ), patch(
                "app.utils.file_upload.cloudinary.uploader.destroy",
                return_value={"result": "ok"},
            ) as mock_destroy:
                # Upload 2 valid images to Cloudinary
                img_res = self.client.post(
                    f"/api/rooms/{room_id}/images",
                    headers=self.owner1_headers,
                    files=[
                        ("files", ("room1.jpg", io.BytesIO(b"fake-jpg-1"), "image/jpeg")),
                        ("files", ("room2.png", io.BytesIO(b"fake-png-2"), "image/png")),
                    ],
                    data={"primary_index": "1"},
                )
                self.assertEqual(img_res.status_code, 201)
                imgs = img_res.json()
                self.assertEqual(len(imgs), 2)
                self.assertTrue(imgs[0]["image_path"].startswith("https://res.cloudinary.com/demo_cloud/"))
                self.assertFalse(imgs[0]["is_primary"])
                self.assertTrue(imgs[1]["is_primary"])

                # Reject invalid extension
                bad_img = self.client.post(
                    f"/api/rooms/{room_id}/images",
                    headers=self.owner1_headers,
                    files=[("files", ("script.txt", io.BytesIO(b"text"), "text/plain"))],
                )
                self.assertEqual(bad_img.status_code, 400)

                # Owner 2 cannot edit or delete Owner 1's room
                forbid_edit = self.client.put(
                    f"/api/rooms/{room_id}",
                    headers=self.owner2_headers,
                    json={"monthly_rent": 9999},
                )
                self.assertEqual(forbid_edit.status_code, 403)

                forbid_del = self.client.delete(
                    f"/api/rooms/{room_id}",
                    headers=self.owner2_headers,
                )
                self.assertEqual(forbid_del.status_code, 403)

                # Owner 1 updates rent
                edit_res = self.client.put(
                    f"/api/rooms/{room_id}",
                    headers=self.owner1_headers,
                    json={"monthly_rent": 12000},
                )
                self.assertEqual(edit_res.status_code, 200)
                self.assertEqual(edit_res.json()["monthly_rent"], 12000)

                # Owner 1 marks room Rented -> hidden from available GET /api/rooms
                avail_res = self.client.patch(
                    f"/api/rooms/{room_id}/availability",
                    headers=self.owner1_headers,
                    json={"availability_status": "Rented"},
                )
                self.assertEqual(avail_res.status_code, 200)
                public_rooms = self.client.get("/api/rooms").json()
                self.assertEqual(len(public_rooms), 0)

                # Owner 1 deletes 1st image -> Cloudinary destroy called once
                del_img_res = self.client.delete(
                    f"/api/rooms/{room_id}/images/{imgs[0]['image_id']}",
                    headers=self.owner1_headers,
                )
                self.assertEqual(del_img_res.status_code, 200)
                self.assertEqual(mock_destroy.call_count, 1)

                # Owner 1 deletes room -> remaining Cloudinary image also destroyed
                del_room_res = self.client.delete(
                    f"/api/rooms/{room_id}",
                    headers=self.owner1_headers,
                )
                self.assertEqual(del_room_res.status_code, 200)
                self.assertEqual(mock_destroy.call_count, 2)


if __name__ == "__main__":
    unittest.main()
