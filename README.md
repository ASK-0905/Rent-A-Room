# Rent A Room – Real-Time Full-Stack Web Application

Rent A Room connects people looking for rental rooms (**Renters**) with property owners listing rooms (**Owners**). It features JWT authentication, multi-role switching, location-based discovery using **SerpAPI Google Maps API** + **Browser Geolocation** + **Leaflet / OpenStreetMap**, cloud-based property image storage on **Cloudinary**, simulated booking advance payments via **Razorpay Test Mode**, and **real-time WebSocket notifications** for enquiries, bookings, and room availability.

---

## Tech Stack

- **Frontend:** React 18, Vite, React Router DOM, Axios, Lucide React, Leaflet + OpenStreetMap, Razorpay Checkout SDK
- **Backend:** Python 3.12, FastAPI, SQLAlchemy ORM, Pydantic, JWT (`python-jose`), `bcrypt`, WebSockets
- **Database:** TiDB Cloud (MySQL-compatible, TLS-enabled via `certifi`)
- **Cloud Image Storage:** Cloudinary (Free Plan — HTTPS `secure_url` stored in TiDB)
- **Payments:** Razorpay Test Mode (`rzp_test_*` keys + HMAC-SHA256 backend signature verification)
- **Location Services:** SerpAPI Google Maps API (server-side only) + Browser Geolocation API + Haversine Distance Calculation

---

## Project Structure

```text
Rent_A_Room_EndToEnd_Project/
├── render.yaml                      # Render deployment blueprint for FastAPI backend
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI entry point, CORS, /ws WebSocket, health/readiness, routers
│   │   ├── database/                # SQLAlchemy Base, engine, TiDB Cloud / MySQL SSL config
│   │   ├── models/                  # users, user_roles, rooms, room_images, enquiries, bookings, payments
│   │   ├── schemas/                 # Pydantic request & response schemas
│   │   ├── routes/                  # auth, users, rooms, locations, enquiries, payments
│   │   ├── services/                # Business logic, SerpAPI, Razorpay Test Mode, rooms, enquiries
│   │   ├── dependencies/            # JWT & role-based access guards
│   │   └── utils/                   # bcrypt/JWT security, Cloudinary uploads, WebSocket manager
│   ├── scripts/                     # Local MySQL -> TiDB Cloud migration utility
│   ├── tests/                       # Unit & integration test suite
│   ├── Procfile                     # PaaS start command (Render / Railway)
│   ├── .env.example
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/              # Navbar, Footer, RoomCard, RoomForm, FilterPanel, MapView, ImageGallery, ProtectedRoute
    │   ├── pages/                   # Home, Login, Signup, RoleSelection, RenterDashboard, OwnerDashboard, AddRoom, EditRoom, RoomDetails, Profile
    │   ├── services/                # Axios client, authService, roomService, locationService, enquiryService, paymentService
    │   ├── context/                 # AuthContext, NotificationContext
    │   ├── hooks/                   # useGeolocation
    │   └── styles/                  # Orange & Ash theme tokens, global & responsive CSS
    ├── vercel.json                  # SPA route rewrites for production hosting
    ├── .env.example
    ├── .env.production.example
    └── package.json
```

---

## Local Setup & Execution (Windows PowerShell)

### 1. Backend Setup
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```
Edit `backend/.env` with your **TiDB Cloud** credentials, `SECRET_KEY`, `SERPAPI_API_KEY`, **Razorpay Test Mode** keys (`rzp_test_...`), and **Cloudinary** credentials.

Run the FastAPI server:
```powershell
uvicorn app.main:app --reload --port 8000
```
- Swagger API Docs: `http://localhost:8000/docs`
- Database Health Check: `http://localhost:8000/api/health/db`
- Deployment Readiness Check: `http://localhost:8000/api/health/readiness`

### 2. Frontend Setup
Open a second PowerShell terminal:
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```
Open `http://localhost:5173`.

---

## Running Automated Tests

From `backend/`:
```powershell
.\venv\Scripts\python.exe -m unittest discover -s tests -v
```

From `frontend/`:
```powershell
npm run build
```

---

## Production Deployment Guide (Stage 10)

### 1. Database (TiDB Cloud Serverless)
- Keep `DB_SSL_MODE=auto` so TLS verification via `certifi` is automatically active on port `4000`.
- All 7 tables (`users`, `user_roles`, `rooms`, `room_images`, `enquiries`, `bookings`, `payments`) are created automatically on FastAPI startup if missing.
- Use `backend/scripts/migrate_local_to_tidb.py` if migrating data from a local MySQL instance.

### 2. Cloud Media Storage (Cloudinary)
- Property photos upload from FastAPI directly to Cloudinary (`rent_a_room/rooms/<room_id>/`) and store HTTPS `secure_url` values in TiDB, ensuring persistent images across ephemeral PaaS redeploys.
- Keep `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` strictly in backend environment variables.

### 3. Payments (Razorpay Test Mode)
- Configure only `rzp_test_*` keys in `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`; the backend rejects live keys (`rzp_live_*`) so all checkout transactions remain simulated.
- `RAZORPAY_KEY_SECRET` stays strictly on FastAPI for HMAC-SHA256 signature verification (`/api/payments/verify`).

### 4. Backend Deployment (Render / Railway)
A ready-to-use `render.yaml` blueprint and `backend/Procfile` are included.
- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/api/health` (and verify `/api/health/readiness` after deploy)
- **Required Environment Variables:**
  - `MYSQL_DATABASE_URL` (or `DB_HOST`, `DB_PORT=4000`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`)
  - `DB_SSL_MODE=auto`
  - `SECRET_KEY` (strong 32+ char random secret)
  - `SERPAPI_API_KEY` (backend only)
  - `RAZORPAY_KEY_ID` (`rzp_test_...`) & `RAZORPAY_KEY_SECRET` (backend only)
  - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER=rent_a_room` (backend only)
  - `FRONTEND_URL` (e.g., `https://your-app.vercel.app`) & optional `CORS_ORIGINS`

### 5. Frontend Deployment (Vercel / Netlify)
- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables** (see `frontend/.env.production.example`):
  - `VITE_API_BASE_URL=https://your-backend-domain.onrender.com/api`
  - `VITE_BACKEND_ORIGIN=https://your-backend-domain.onrender.com`
- `frontend/vercel.json` is included to rewrite all SPA routes to `/index.html`.
- Ensure HTTPS is enabled on both frontend and backend so `NotificationContext` automatically upgrades WebSockets to `wss://`, Razorpay Checkout runs over HTTPS, and Browser Geolocation works in production browsers.
