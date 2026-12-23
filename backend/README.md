# Rent A Room – Backend (FastAPI + SQLAlchemy + TiDB Cloud)

## Setup (Windows PowerShell)

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Update `.env` with your TiDB Cloud credentials (`MYSQL_DATABASE_URL` or `DB_HOST`/`DB_USER`/`DB_PASSWORD`), `SECRET_KEY`, `SERPAPI_API_KEY`, **Razorpay Test Mode** keys (`RAZORPAY_KEY_ID=rzp_test_...`, `RAZORPAY_KEY_SECRET`), and **Cloudinary** credentials (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`).

## Migrate Data from Local MySQL to TiDB Cloud

```powershell
cd backend
.\venv\Scripts\python.exe scripts\migrate_local_to_tidb.py `
  --source "mysql+pymysql://root:YOUR_LOCAL_PASSWORD@localhost:3306/rent_a_room_db"
```

## Run Development Server

```powershell
uvicorn app.main:app --reload --port 8000
```

- API Root: http://localhost:8000
- Swagger Docs: http://localhost:8000/docs
- DB Health Check: http://localhost:8000/api/health/db
- Readiness Check: http://localhost:8000/api/health/readiness
