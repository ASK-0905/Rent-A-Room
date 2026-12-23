import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.database.connection import get_db
from app.main import app


class TestEnquiriesAndWebSockets(unittest.TestCase):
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

        # Register Owner
        owner_res = cls.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Arjun Reddy",
                "email": "arjun.owner@example.com",
                "phone_number": "9876533333",
                "password": "password123",
                "confirm_password": "password123",
            },
        )
        cls.owner_token = owner_res.json()["access_token"]
        cls.owner_headers = {"Authorization": f"Bearer {cls.owner_token}"}
        cls.client.post("/api/users/roles", headers=cls.owner_headers, json={"role_name": "Owner"})

        # Register Renter
        renter_res = cls.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Sneha Patel",
                "email": "sneha.renter@example.com",
                "phone_number": "9876544444",
                "password": "password123",
                "confirm_password": "password123",
            },
        )
        cls.renter_token = renter_res.json()["access_token"]
        cls.renter_headers = {"Authorization": f"Bearer {cls.renter_token}"}
        cls.client.post("/api/users/roles", headers=cls.renter_headers, json={"role_name": "Renter"})

        # Create Room
        room_res = cls.client.post(
            "/api/rooms",
            headers=cls.owner_headers,
            json={
                "room_title": "Banjara Hills Private Room",
                "description": "Calm residential locality with Wi-Fi and parking.",
                "room_type": "Single",
                "monthly_rent": 14000,
                "security_deposit": 25000,
                "is_negotiable": True,
                "water_supply": "Best",
                "electricity": "Best",
                "furnished_status": "Furnished",
                "attached_bathroom": True,
                "parking": True,
                "wifi": True,
                "kitchen_available": True,
                "country": "India",
                "state": "Telangana",
                "city": "Hyderabad",
                "locality": "Banjara Hills",
                "pincode": "500034",
                "address": "Road No 12, Banjara Hills",
                "latitude": 17.4156,
                "longitude": 78.4347,
            },
        )
        cls.room_id = room_res.json()["room_id"]

    @classmethod
    def tearDownClass(cls):
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=cls.engine)

    def test_01_owner_cannot_enquire_own_room(self):
        res = self.client.post(
            "/api/enquiries",
            headers=self.owner_headers,
            json={"room_id": self.room_id, "message": "Testing own room"},
        )
        self.assertEqual(res.status_code, 400)

    def test_02_realtime_enquiries_and_availability_broadcast(self):
        with self.client.websocket_connect(f"/ws?token={self.owner_token}") as owner_ws:
            with self.client.websocket_connect(f"/ws?token={self.renter_token}") as renter_ws:
                # 1. Renter sends enquiry -> Owner receives new_enquiry WebSocket event
                enq_res = self.client.post(
                    "/api/enquiries",
                    headers=self.renter_headers,
                    json={
                        "room_id": self.room_id,
                        "message": "Is this room available from the 1st?",
                    },
                )
                self.assertEqual(enq_res.status_code, 201)
                enquiry_id = enq_res.json()["enquiry_id"]

                owner_event = owner_ws.receive_json()
                self.assertEqual(owner_event["type"], "new_enquiry")
                self.assertEqual(owner_event["enquiry_id"], enquiry_id)

                # 2. Renter cannot update enquiry status
                forbid = self.client.patch(
                    f"/api/enquiries/{enquiry_id}",
                    headers=self.renter_headers,
                    json={"enquiry_status": "Accepted"},
                )
                self.assertEqual(forbid.status_code, 403)

                # 3. Owner updates enquiry status -> Renter receives enquiry_updated event
                patch_res = self.client.patch(
                    f"/api/enquiries/{enquiry_id}",
                    headers=self.owner_headers,
                    json={"enquiry_status": "Accepted"},
                )
                self.assertEqual(patch_res.status_code, 200)
                self.assertEqual(patch_res.json()["enquiry_status"], "Accepted")

                renter_event = renter_ws.receive_json()
                self.assertEqual(renter_event["type"], "enquiry_updated")
                self.assertEqual(renter_event["enquiry_status"], "Accepted")

                # 4. Owner marks room Rented -> broadcast received by Renter
                avail_res = self.client.patch(
                    f"/api/rooms/{self.room_id}/availability",
                    headers=self.owner_headers,
                    json={"availability_status": "Rented"},
                )
                self.assertEqual(avail_res.status_code, 200)
                broadcast_event = renter_ws.receive_json()
                self.assertEqual(broadcast_event["type"], "room_availability_updated")
                self.assertEqual(broadcast_event["availability_status"], "Rented")

        # Verify GET endpoints
        received = self.client.get("/api/enquiries/received", headers=self.owner_headers)
        self.assertEqual(received.status_code, 200)
        self.assertEqual(len(received.json()), 1)

        sent = self.client.get("/api/enquiries/sent", headers=self.renter_headers)
        self.assertEqual(sent.status_code, 200)
        self.assertEqual(sent.json()[0]["enquiry_status"], "Accepted")


if __name__ == "__main__":
    unittest.main()
