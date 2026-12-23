import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.database.connection import get_db
from app.main import app
from app.models.user import User


class TestAuthentication(unittest.TestCase):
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

    @classmethod
    def tearDownClass(cls):
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=cls.engine)

    def test_01_signup_success_and_password_hashed(self):
        res = self.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Aarav Sharma",
                "email": "aarav@example.com",
                "phone_number": "9876543210",
                "password": "secret123",
                "confirm_password": "secret123",
            },
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertIn("access_token", data)
        self.assertEqual(data["user"]["email"], "aarav@example.com")
        self.assertEqual(data["user"]["full_name"], "Aarav Sharma")

        # Confirm password is stored hashed, never plaintext
        db = self.TestingSessionLocal()
        try:
            user = db.query(User).filter(User.email == "aarav@example.com").first()
            self.assertIsNotNone(user)
            self.assertNotEqual(user.password_hash, "secret123")
            self.assertTrue(user.password_hash.startswith("$2"))
        finally:
            db.close()

    def test_02_signup_duplicate_email_rejected(self):
        res = self.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Aarav Duplicate",
                "email": "aarav@example.com",
                "phone_number": "9876543211",
                "password": "secret123",
                "confirm_password": "secret123",
            },
        )
        self.assertEqual(res.status_code, 409)

    def test_03_signup_password_mismatch_rejected(self):
        res = self.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Mismatch User",
                "email": "mismatch@example.com",
                "phone_number": "9876543212",
                "password": "secret123",
                "confirm_password": "different123",
            },
        )
        self.assertEqual(res.status_code, 422)

    def test_04_login_success(self):
        res = self.client.post(
            "/api/auth/login",
            json={"email": "aarav@example.com", "password": "secret123"},
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("access_token", data)
        self.assertEqual(data["token_type"], "bearer")

    def test_05_login_invalid_credentials(self):
        res = self.client.post(
            "/api/auth/login",
            json={"email": "aarav@example.com", "password": "wrongpassword"},
        )
        self.assertEqual(res.status_code, 401)

    def test_06_protected_me_requires_valid_jwt(self):
        # Missing token
        res_unauth = self.client.get("/api/auth/me")
        self.assertEqual(res_unauth.status_code, 401)

        # Invalid token
        res_bad = self.client.get(
            "/api/auth/me",
            headers={"Authorization": "Bearer invalid.jwt.token"},
        )
        self.assertEqual(res_bad.status_code, 401)

        # Valid token from login
        login_res = self.client.post(
            "/api/auth/login",
            json={"email": "aarav@example.com", "password": "secret123"},
        )
        token = login_res.json()["access_token"]
        res_ok = self.client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(res_ok.status_code, 200)
        self.assertEqual(res_ok.json()["email"], "aarav@example.com")

        # Logout
        res_logout = self.client.post(
            "/api/auth/logout",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(res_logout.status_code, 200)


if __name__ == "__main__":
    unittest.main()
