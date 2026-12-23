import hashlib
import hmac
import os
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.database.connection import get_db
from app.main import app


class TestRazorpayPayments(unittest.TestCase):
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
                "full_name": "Vikram Owner",
                "email": "vikram.pay@example.com",
                "phone_number": "9876500111",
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
                "full_name": "Ananya Renter",
                "email": "ananya.pay@example.com",
                "phone_number": "9876500222",
                "password": "password123",
                "confirm_password": "password123",
            },
        )
        cls.renter_token = renter_res.json()["access_token"]
        cls.renter_headers = {"Authorization": f"Bearer {cls.renter_token}"}
        cls.client.post("/api/users/roles", headers=cls.renter_headers, json={"role_name": "Renter"})

        # Create Room (rent = 12000 -> 25% token = 3000)
        room_res = cls.client.post(
            "/api/rooms",
            headers=cls.owner_headers,
            json={
                "room_title": "Indiranagar Studio Room",
                "description": "Furnished studio room with high-speed Wi-Fi.",
                "room_type": "Single",
                "monthly_rent": 12000,
                "security_deposit": 24000,
                "is_negotiable": False,
                "water_supply": "Best",
                "electricity": "Best",
                "furnished_status": "Furnished",
                "attached_bathroom": True,
                "parking": True,
                "wifi": True,
                "kitchen_available": True,
                "country": "India",
                "state": "Karnataka",
                "city": "Bengaluru",
                "locality": "Indiranagar",
                "pincode": "560038",
                "address": "100 Feet Road, Indiranagar",
                "latitude": 12.9784,
                "longitude": 77.6408,
            },
        )
        cls.room_id = room_res.json()["room_id"]

    @classmethod
    def tearDownClass(cls):
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=cls.engine)

    def test_01_live_keys_strictly_rejected(self):
        with patch.dict(
            os.environ,
            {
                "RAZORPAY_KEY_ID": "rzp_live_forbidden123",
                "RAZORPAY_KEY_SECRET": "secret_live_123",
            },
        ):
            res = self.client.post(
                "/api/payments/create-order",
                headers=self.renter_headers,
                json={"room_id": self.room_id, "payment_plan": "token"},
            )
            self.assertEqual(res.status_code, 400)

    def test_02_create_order_and_verify_signature_flow(self):
        test_key_id = "rzp_test_demo123456"
        test_secret = "rzp_test_secret_987654"

        with patch.dict(
            os.environ,
            {
                "RAZORPAY_KEY_ID": test_key_id,
                "RAZORPAY_KEY_SECRET": test_secret,
            },
        ):
            # Owner cannot book own room
            own_res = self.client.post(
                "/api/payments/create-order",
                headers=self.owner_headers,
                json={"room_id": self.room_id, "payment_plan": "token"},
            )
            self.assertEqual(own_res.status_code, 400)

            with patch(
                "app.services.payment_service._create_razorpay_order_remote",
                new=AsyncMock(return_value={"id": "order_TestOrder001", "amount": 300000}),
            ):
                order_res = self.client.post(
                    "/api/payments/create-order",
                    headers=self.renter_headers,
                    json={"room_id": self.room_id, "payment_plan": "token"},
                )
            self.assertEqual(order_res.status_code, 201)
            order_data = order_res.json()
            self.assertEqual(order_data["amount_inr"], 3000.0)
            self.assertEqual(order_data["amount_paise"], 300000)
            self.assertEqual(order_data["razorpay_key_id"], test_key_id)
            self.assertTrue(order_data["is_test_mode"])

            booking_id = order_data["booking_id"]
            order_id = order_data["razorpay_order_id"]
            payment_id = "pay_TestPay001"

            # Tampered signature rejected
            bad_verify = self.client.post(
                "/api/payments/verify",
                headers=self.renter_headers,
                json={
                    "booking_id": booking_id,
                    "razorpay_order_id": order_id,
                    "razorpay_payment_id": payment_id,
                    "razorpay_signature": "tampered_invalid_signature_12345",
                },
            )
            self.assertEqual(bad_verify.status_code, 400)

            # Valid HMAC-SHA256 signature succeeds and notifies owner over WebSocket
            valid_sig = hmac.new(
                test_secret.encode("utf-8"),
                f"{order_id}|{payment_id}".encode("utf-8"),
                hashlib.sha256,
            ).hexdigest()

            with self.client.websocket_connect(f"/ws?token={self.owner_token}") as owner_ws:
                ok_verify = self.client.post(
                    "/api/payments/verify",
                    headers=self.renter_headers,
                    json={
                        "booking_id": booking_id,
                        "razorpay_order_id": order_id,
                        "razorpay_payment_id": payment_id,
                        "razorpay_signature": valid_sig,
                    },
                )
                self.assertEqual(ok_verify.status_code, 200)
                confirmed = ok_verify.json()
                self.assertEqual(confirmed["booking_status"], "Confirmed")
                self.assertEqual(confirmed["payment"]["payment_status"], "Paid")
                self.assertEqual(confirmed["payment"]["razorpay_payment_id"], payment_id)

                ws_event = owner_ws.receive_json()
                self.assertEqual(ws_event["type"], "booking_confirmed")
                self.assertEqual(ws_event["booking_id"], booking_id)

        # Renter and Owner booking list endpoints
        my_bk = self.client.get("/api/payments/my-bookings", headers=self.renter_headers)
        self.assertEqual(my_bk.status_code, 200)
        self.assertEqual(len(my_bk.json()), 1)

        rec_bk = self.client.get("/api/payments/received-bookings", headers=self.owner_headers)
        self.assertEqual(rec_bk.status_code, 200)
        self.assertEqual(len(rec_bk.json()), 1)

    def test_03_failure_recording(self):
        with patch.dict(
            os.environ,
            {
                "RAZORPAY_KEY_ID": "rzp_test_demo123456",
                "RAZORPAY_KEY_SECRET": "rzp_test_secret_987654",
            },
        ):
            with patch(
                "app.services.payment_service._create_razorpay_order_remote",
                new=AsyncMock(return_value={"id": "order_TestOrderFail002", "amount": 1200000}),
            ):
                order_res = self.client.post(
                    "/api/payments/create-order",
                    headers=self.renter_headers,
                    json={"room_id": self.room_id, "payment_plan": "full_rent"},
                )
            booking_id = order_res.json()["booking_id"]

            fail_res = self.client.post(
                "/api/payments/failure",
                headers=self.renter_headers,
                json={
                    "booking_id": booking_id,
                    "razorpay_order_id": "order_TestOrderFail002",
                    "reason": "Checkout closed by user",
                },
            )
            self.assertEqual(fail_res.status_code, 200)
            self.assertEqual(fail_res.json()["booking_status"], "Failed")
            self.assertEqual(fail_res.json()["payment"]["payment_status"], "Failed")


if __name__ == "__main__":
    unittest.main()
