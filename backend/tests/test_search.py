import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.database.connection import get_db
from app.main import app


class TestRoomSearchAndPrivacy(unittest.TestCase):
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
                "full_name": "Kiran Rao",
                "email": "kiran.owner@example.com",
                "phone_number": "9876511111",
                "password": "password123",
                "confirm_password": "password123",
            },
        )
        cls.owner_headers = {"Authorization": f"Bearer {owner_res.json()['access_token']}"}
        cls.client.post("/api/users/roles", headers=cls.owner_headers, json={"role_name": "Owner"})

        # Register Renter
        renter_res = cls.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Meera Nair",
                "email": "meera.renter@example.com",
                "phone_number": "9876522222",
                "password": "password123",
                "confirm_password": "password123",
            },
        )
        cls.renter_headers = {"Authorization": f"Bearer {renter_res.json()['access_token']}"}

        # Seed 3 rooms: two Available (different locations & rents), one Rented
        r1 = cls.client.post(
            "/api/rooms",
            headers=cls.owner_headers,
            json={
                "room_title": "Madhapur Single Deluxe",
                "description": "Near Hitech City Metro with Wi-Fi and parking.",
                "room_type": "Single",
                "monthly_rent": 12000,
                "security_deposit": 20000,
                "is_negotiable": True,
                "water_supply": "Best",
                "electricity": "Best",
                "furnished_status": "Furnished",
                "attached_bathroom": True,
                "parking": True,
                "wifi": True,
                "kitchen_available": False,
                "country": "India",
                "state": "Telangana",
                "city": "Hyderabad",
                "locality": "Madhapur",
                "pincode": "500081",
                "address": "Street 4, Madhapur",
                "latitude": 17.4485,
                "longitude": 78.3908,
                "availability_status": "Available",
            },
        )
        cls.room1_id = r1.json()["room_id"]

        cls.client.post(
            "/api/rooms",
            headers=cls.owner_headers,
            json={
                "room_title": "Gachibowli Shared Room",
                "description": "Budget shared room close to IT parks.",
                "room_type": "Shared",
                "monthly_rent": 7500,
                "security_deposit": 10000,
                "is_negotiable": False,
                "water_supply": "Good",
                "electricity": "Good",
                "furnished_status": "Unfurnished",
                "attached_bathroom": False,
                "parking": False,
                "wifi": True,
                "kitchen_available": True,
                "country": "India",
                "state": "Telangana",
                "city": "Hyderabad",
                "locality": "Gachibowli",
                "pincode": "500032",
                "address": "Lane 2, Gachibowli",
                "latitude": 17.4401,
                "longitude": 78.3489,
                "availability_status": "Available",
            },
        )

        cls.client.post(
            "/api/rooms",
            headers=cls.owner_headers,
            json={
                "room_title": "Already Rented Room",
                "description": "Should not appear in available searches.",
                "room_type": "Single",
                "monthly_rent": 9000,
                "security_deposit": 9000,
                "is_negotiable": False,
                "water_supply": "Good",
                "electricity": "Good",
                "furnished_status": "Furnished",
                "attached_bathroom": True,
                "parking": False,
                "wifi": False,
                "kitchen_available": False,
                "country": "India",
                "state": "Telangana",
                "city": "Hyderabad",
                "locality": "Kondapur",
                "pincode": "500084",
                "address": "Kondapur Main Road",
                "latitude": 17.4622,
                "longitude": 78.3568,
                "availability_status": "Rented",
            },
        )

    @classmethod
    def tearDownClass(cls):
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=cls.engine)

    def test_01_search_excludes_rented_and_filters_correctly(self):
        all_res = self.client.get("/api/rooms/search")
        self.assertEqual(all_res.status_code, 200)
        self.assertEqual(len(all_res.json()), 2)

        # Even if caller passes availability=Rented, public search only returns Available rooms
        rented_attempt = self.client.get(
            "/api/rooms/search",
            params={"availability": "Rented"},
        )
        self.assertEqual(rented_attempt.status_code, 200)
        self.assertTrue(
            all(r["availability_status"] == "Available" for r in rented_attempt.json())
        )

        # Filter by rent & parking
        filtered = self.client.get(
            "/api/rooms/search",
            params={"min_rent": 10000, "parking": "true", "water_supply": "Best"},
        )
        self.assertEqual(filtered.status_code, 200)
        self.assertEqual(len(filtered.json()), 1)
        self.assertEqual(filtered.json()[0]["locality"], "Madhapur")

        # Sort lowest rent
        sorted_res = self.client.get(
            "/api/rooms/search",
            params={"sort_by": "lowest_rent"},
        )
        rents = [item["monthly_rent"] for item in sorted_res.json()]
        self.assertEqual(rents, [7500.0, 12000.0])

    def test_02_nearby_distance_calculation_and_sorting(self):
        # Coordinates right next to Madhapur (17.4485, 78.3908)
        nearby = self.client.get(
            "/api/rooms/nearby",
            params={"latitude": 17.449, "longitude": 78.391, "radius": 10},
        )
        self.assertEqual(nearby.status_code, 200)
        data = nearby.json()
        self.assertEqual(len(data), 2)
        self.assertEqual(data[0]["locality"], "Madhapur")
        self.assertLess(data[0]["distance_km"], data[1]["distance_km"])

        # Tight radius (1 km) should only return Madhapur
        tight = self.client.get(
            "/api/rooms/nearby",
            params={"latitude": 17.449, "longitude": 78.391, "radius": 1},
        )
        self.assertEqual(len(tight.json()), 1)

    def test_03_owner_contact_privacy(self):
        # Unauthenticated request hides phone/email
        anon = self.client.get(f"/api/rooms/{self.room1_id}").json()
        self.assertEqual(anon["owner"]["full_name"], "Kiran Rao")
        self.assertEqual(anon["owner"]["phone_number"], "Login to view")
        self.assertEqual(anon["owner"]["email"], "Login to view")

        # Authenticated request reveals phone/email
        authed = self.client.get(
            f"/api/rooms/{self.room1_id}",
            headers=self.renter_headers,
        ).json()
        self.assertEqual(authed["owner"]["phone_number"], "9876511111")
        self.assertEqual(authed["owner"]["email"], "kiran.owner@example.com")


if __name__ == "__main__":
    unittest.main()
