import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.database.connection import get_db
from app.main import app


class TestUserRolesAndProfile(unittest.TestCase):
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

        signup_res = cls.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Priya Nair",
                "email": "priya@example.com",
                "phone_number": "9876501234",
                "password": "password123",
                "confirm_password": "password123",
            },
        )
        cls.token = signup_res.json()["access_token"]
        cls.headers = {"Authorization": f"Bearer {cls.token}"}

    @classmethod
    def tearDownClass(cls):
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=cls.engine)

    def test_01_read_and_update_profile(self):
        res_get = self.client.get("/api/users/profile", headers=self.headers)
        self.assertEqual(res_get.status_code, 200)
        self.assertEqual(res_get.json()["full_name"], "Priya Nair")

        res_put = self.client.put(
            "/api/users/profile",
            headers=self.headers,
            json={"full_name": "Priya Menon", "phone_number": "9988776655"},
        )
        self.assertEqual(res_put.status_code, 200)
        self.assertEqual(res_put.json()["full_name"], "Priya Menon")
        self.assertEqual(res_put.json()["phone_number"], "9988776655")

    def test_02_assign_multiple_roles_idempotent(self):
        # Assign Renter
        res_renter = self.client.post(
            "/api/users/roles",
            headers=self.headers,
            json={"role_name": "Renter"},
        )
        self.assertEqual(res_renter.status_code, 200)
        self.assertEqual(res_renter.json()["roles"], ["Renter"])

        # Assign Owner as well (multiple roles supported)
        res_owner = self.client.post(
            "/api/users/roles",
            headers=self.headers,
            json={"role_name": "Owner"},
        )
        self.assertEqual(res_owner.status_code, 200)
        self.assertCountEqual(res_owner.json()["roles"], ["Renter", "Owner"])

        # Re-assigning Renter should not duplicate
        res_repeat = self.client.post(
            "/api/users/roles",
            headers=self.headers,
            json={"role_name": "Renter"},
        )
        self.assertEqual(res_repeat.status_code, 200)
        self.assertEqual(len(res_repeat.json()["roles"]), 2)

        # GET /api/users/roles returns both
        res_list = self.client.get("/api/users/roles", headers=self.headers)
        self.assertEqual(res_list.status_code, 200)
        self.assertCountEqual(res_list.json()["roles"], ["Renter", "Owner"])

    def test_03_invalid_role_rejected(self):
        res = self.client.post(
            "/api/users/roles",
            headers=self.headers,
            json={"role_name": "Admin"},
        )
        self.assertEqual(res.status_code, 422)


if __name__ == "__main__":
    unittest.main()
