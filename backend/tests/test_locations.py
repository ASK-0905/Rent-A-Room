import os
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.main import app
from app.services import location_service


class TestLocationSerpAPI(unittest.TestCase):
    def setUp(self):
        location_service._location_cache.clear()
        self.client = TestClient(app)
        self.orig_key = os.environ.get("SERPAPI_API_KEY")

    def tearDown(self):
        if self.orig_key is None:
            os.environ.pop("SERPAPI_API_KEY", None)
        else:
            os.environ["SERPAPI_API_KEY"] = self.orig_key
        location_service._location_cache.clear()

    def test_01_missing_serpapi_key_returns_503(self):
        os.environ["SERPAPI_API_KEY"] = "your_serpapi_api_key_here"
        res = self.client.get("/api/locations/search", params={"q": "Madhapur"})
        self.assertEqual(res.status_code, 503)

    def test_02_search_place_details_geocode_and_cache(self):
        os.environ["SERPAPI_API_KEY"] = "test_serpapi_key_123"

        mock_search_payload = {
            "local_results": [
                {
                    "title": "Madhapur Metro Station",
                    "address": "Madhapur, Hyderabad, Telangana",
                    "place_id": "ChIJ123",
                    "data_id": "0x3bcb:0x123",
                    "type": "Subway station",
                    "gps_coordinates": {"latitude": 17.4372, "longitude": 78.3983},
                }
            ]
        }

        mock_place_payload = {
            "place_results": {
                "title": "Madhapur Metro Station",
                "address": "Madhapur, Hyderabad, Telangana 500081",
                "place_id": "ChIJ123",
                "rating": 4.4,
                "gps_coordinates": {"latitude": 17.4372, "longitude": 78.3983},
            }
        }

        with patch(
            "app.services.location_service._call_serpapi",
            new=AsyncMock(return_value=mock_search_payload),
        ) as mocked_call:
            res1 = self.client.get("/api/locations/search", params={"q": "Madhapur"})
            self.assertEqual(res1.status_code, 200)
            self.assertEqual(len(res1.json()), 1)
            self.assertEqual(res1.json()[0]["latitude"], 17.4372)

            # Second identical call should hit cache without another SerpAPI call
            res2 = self.client.get("/api/locations/search", params={"q": "Madhapur"})
            self.assertEqual(res2.status_code, 200)
            self.assertEqual(mocked_call.await_count, 1)

            # Geocode uses the same cached result
            geo = self.client.get("/api/locations/geocode", params={"q": "Madhapur"})
            self.assertEqual(geo.status_code, 200)
            self.assertEqual(geo.json()["longitude"], 78.3983)

        with patch(
            "app.services.location_service._call_serpapi",
            new=AsyncMock(return_value=mock_place_payload),
        ):
            details = self.client.get(
                "/api/locations/place-details",
                params={"place_id": "ChIJ123"},
            )
            self.assertEqual(details.status_code, 200)
            self.assertEqual(details.json()["rating"], 4.4)


if __name__ == "__main__":
    unittest.main()
