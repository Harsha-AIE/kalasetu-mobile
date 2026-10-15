# KalaSetu API Platform (Python + FastAPI Backend)

Welcome to the backend service ecosystem for the **KalaSetu Traditional Indian Art Platform**. 

This backend is designed with a professional, domain-driven architecture structured for high-performance mobile APIs, utilizing **FastAPI**, **MongoDB** (via async Motor client), and **Cloudflare R2 Storage** (S3-compatible image uploads).

---

## 📁 Folder Structure

```text
backend/
├── app/
│   ├── api/
│   │   ├── deps.py          # Secure dependencies (JWT extractors & role authorization)
│   │   └── v1/
│   │       ├── api.py       # Main API router registering all endpoints
│   │       ├── artist/      # Artist endpoints (auth, dashboard, portfolio, sales, support)
│   │       ├── consumer/    # Consumer endpoints (auth, explore, orders, reviews)
│   │       └── storage.py   # R2 upload routes (multipart file receiver)
│   ├── core/
│   │   ├── config.py        # Settings management & validation via Pydantic
│   │   ├── database.py      # Async Motor client initialization & lifespans
│   │   ├── security.py      # Token credentials encoder/decoder via PyJWT
│   │   └── storage.py       # Cloudflare R2 Client wrapper (S3-Compatible)
│   ├── models/
│   │   └── base.py          # Database helpers (Pydantic ObjectId serializer)
│   ├── schemas/
│   │   ├── artwork.py       # Artwork listing & category suggestion schemas
│   │   ├── finance.py       # Payouts & wallet stats DTOs
│   │   ├── order.py         # Cart checkouts & delivery timelines schemas
│   │   ├── review.py        # Customer rating schemas
│   │   ├── support.py       # Artist helpline tickets schemas
│   │   └── user.py          # Authentication payload validators
├── tests/                   # Future test files folder (pytest)
├── main.py                  # Application entry point (FastAPI core, CORS, Exception catcher)
├── .env                     # Local environment settings file (ignored by git)
├── .env.example             # Configuration variables blueprint
├── Dockerfile               # Container deployment configuration
├── requirements.txt         # Production-grade dependencies list
└── seed.py                  # Database seeder (loads authentic monorepo mock data)
```

---

## ⚙️ Local Configuration

Copy the example environment file and fill in your credentials:

```bash
cp .env.example .env
```

### Configuration Variables
*   `MONGODB_URL`: Your MongoDB connection string.
*   `MONGODB_DB_NAME`: Database name (defaults to `kalasetu`).
*   `JWT_SECRET_KEY`: Hex-encoded key to sign JWT tokens.
*   `R2_BUCKET_NAME`: The target R2 bucket name.
*   `R2_ACCESS_KEY_ID`: Cloudflare R2 Access Key.
*   `R2_SECRET_ACCESS_KEY`: Cloudflare R2 Secret Access Key.
*   `R2_ENDPOINT`: Endpoint URL (e.g. `https://<account_id>.r2.cloudflarestorage.com`).
*   `R2_PUBLIC_URL`: Dev/dev public domain where R2 files can be downloaded.

> [!NOTE]
> If Cloudflare R2 variables are not set, uploads fall back to **local storage**. Files are saved to `backend/uploads/` (git-ignored) and served by the API at `/uploads/<file>`, so local development works offline. Use real R2 credentials for anything shared or deployed.

---

## 🚀 Running the Server Locally

### 1. Setup Virtual Environment
```bash
python -m venv venv
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Seed Database
Run the seeder script to populate your database with initial users, artworks, reviews, and transaction history matching the React Native apps:
```bash
python seed.py
```

### 4. Boot Up Web Server
Run from inside `backend/` (that is where `main.py` lives):
```bash
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
`--host 0.0.0.0` lets phones on the same Wi-Fi reach the API.

> Seeded users have no password — register a new account from the apps to log in.
The server will start running on **`http://localhost:8000`**.

---

## 🐳 Running with Docker

Run containerized backend using:

```bash
docker build -t kalasetu-backend .
docker run -p 8000:8000 --env-file .env kalasetu-backend
```

---

## 📖 API Documentation & Swagger

Once the server is running, visit:
*   Interactive Swagger Docs: [http://localhost:8000/docs](http://localhost:8000/docs)
*   ReDoc (Alternative format): [http://localhost:8000/redoc](http://localhost:8000/redoc)
*   System Health Check: [http://localhost:8000/health](http://localhost:8000/health)
