# FixMyCity — Civic Complaint & Redressal Portal

FixMyCity is a modern, transparent civic complaint management and redressal web application inspired by public grievance platforms. It enables citizens to report local infrastructure issues (potholes, garbage dumps, drainage, streetlights, water supply), track resolution milestones in real time, engage in ward discussions, and earn rewards, while providing municipal administrators with a command center to triage complaints and dispatch ward officers under the Citizen Service Guarantee Charter.

---

## Architecture & Tech Stack

- **Frontend**: React 18, Vite 6, Tailwind CSS, React Router v6, Lucide Icons, Inter font, Canvas Confetti.
- **Backend**: Python 3, FastAPI, Uvicorn (ASGI), SQLAlchemy ORM, Pydantic v2, Pillow.
- **Database**: SQLite (persisted in `backend/fixmycity.db`).
- **Security & Auth**:
  - `bcrypt` password hashing (`rounds = 12`).
  - Signed JWT tokens (`HS256`) using required `JWT_SECRET` environment variable (the backend refuses to start if `JWT_SECRET` is missing or a placeholder).
  - Role-based access control: Citizen tokens receive `403 Forbidden` on admin endpoints; `POST /api/complaints` requires authentication and derives reporter identity exclusively from the JWT token.
  - Strict public/private schema separation: `PublicComplaintResponse` omits `citizenEmail`, `contact`, and officer `phone` on public endpoints (`GET /api/complaints`, `GET /api/complaints/{id}`); `ComplaintResponse` exposes private fields only to the complaint owner or an Admin.
  - Email-only MFA OTP verification via Gmail SMTP (`smtp.gmail.com:587` STARTTLS): single-use 6-digit OTPs, 3-minute expiry, and 15-minute lockout after 5 failed attempts.
  - Hardened evidence upload validation: accepts only `JPG`/`PNG`/`WEBP`, enforces `MAX_UPLOAD_MB` (default `5` MB), verifies both declared `Content-Type` and actual binary image header/structure, assigns random UUID filenames, and strips all EXIF metadata.
  - Strictly configured CORS via `ALLOWED_ORIGINS` (comma-separated origins).
  - Persistent single-upvote-per-user toggle (`complaint_upvotes` table with unique constraint) and real per-user `hasUpvoted` flag.
  - Sequential collision-free ticket IDs (`CM-0001` format via database counter) and `BASE_URL`-configured attachment URLs.
  - Server-authoritative statistics (`GET /api/stats`), portal content (`GET /api/portal/content`), rewards (`GET /api/rewards`, `GET /api/rewards/claimed`), and DB-backed CityAssist RAG + owner-scoped ticket lookup (`POST /api/assist`).

---

## Quickstart & Setup

### Prerequisites
- **Node.js** (v18 or higher) & `npm`
- **Python** (v3.10 or higher) & `pip`

---

### Step 1: Configure Environment Variables

1. **Backend (`backend/.env`)**:
   Copy [`backend/.env.example`](backend/.env.example) to `backend/.env` and configure real values:
   ```powershell
   copy backend\.env.example backend\.env
   ```
   Generate a strong random `JWT_SECRET`:
   ```powershell
   python -c "import secrets; print(secrets.token_hex(32))"
   ```
   Fill in `backend/.env`:
   - `JWT_SECRET`: Your generated random secret (required at startup).
   - `MAX_UPLOAD_MB`: Maximum evidence photo upload size in MB (default `5`).
   - `BASE_URL`: Public backend origin for uploaded media URLs (e.g. `http://127.0.0.1:8000`).
   - `ALLOWED_ORIGINS`: Comma-separated list of allowed CORS frontend origins (e.g. `http://127.0.0.1:5173,http://localhost:5173`).
   - `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USE_TLS=true`
   - `SMTP_USER` & `SMTP_FROM`: Your Gmail address.
   - `SMTP_PASS`: Your 16-character Google App Password (requires Google 2-Step Verification).

2. **Frontend (`frontend/.env`)**:
   Copy [`frontend/.env.example`](frontend/.env.example) to `frontend/.env`:
   ```powershell
   copy frontend\.env.example frontend\.env
   ```

> **Security Note**: Both `backend/.env` and `frontend/.env` are ignored by `.gitignore`. Never commit real secrets or App Passwords.

---

### Step 2: Backend Setup & Database Seeding

Open a terminal in the root folder (`F:\fyp`):

```powershell
# 1. Install Python requirements
python -m pip install -r backend/requirements.txt

# 2. Seed database with initial complaints, officers, and rewards
python backend/seed.py

# 3. Start the FastAPI backend server
cd backend
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

- **Backend API**: `http://127.0.0.1:8000`
- **Interactive Swagger Docs**: `http://127.0.0.1:8000/docs`
- **Health Check**: `http://127.0.0.1:8000/api/health`

---

### Step 3: Frontend Setup & Dev Server

Open a second terminal in the root folder (`F:\fyp`):

```powershell
cd frontend
npm install
npm run dev
```

- **Frontend Application**: `http://127.0.0.1:5173`

---

## Automated Security & Integration Tests

Run the OTP security & Gmail SMTP suite and the API/upload hardening suite:

```powershell
python backend/tests/test_otp_security.py
python backend/tests/test_security_hardening.py
python backend/tests/test_p1_p2_features.py
```

---

## Citizen Charter SLA Turnaround Targets

Under the FixMyCity civic framework, municipal service deadlines are statutory:
- **Water Supply Emergency**: 12 Hours SLA
- **Drainage & Open Sewer Lid**: 24 Hours SLA
- **Garbage & Sanitation**: 24 Hours SLA
- **Streetlights Restoration**: 24 Hours SLA
- **Road Potholes & Asphalt**: 48 Hours SLA

If a deadline is breached, the ticket is flagged for priority administrative escalation.

## Demo Mode & Simulated Historical Dataset

To explore FixMyCity with a large simulated 12-month dataset (**3,200+ complaints across 10 wards**) without touching your primary database:

1. **Seed the isolated demo SQLite database** (`backend/fixmycity_demo.db`):
   ```bash
   cd backend
   DEMO_MODE=true python seed_demo.py
   ```
   *(On Windows PowerShell: `$env:DEMO_MODE="true"; python seed_demo.py`)*

2. **Start the backend in Demo Mode**:
   ```bash
   cd backend
   DEMO_MODE=true uvicorn main:app --host 127.0.0.1 --port 8000
   ```
   *(On Windows PowerShell: `$env:DEMO_MODE="true"; python -m uvicorn main:app --host 127.0.0.1 --port 8000`)*

When `DEMO_MODE=true` is active, `GET /api/meta` returns `{"demo_mode": true}` and the frontend displays a top banner: **DEMO DATA: simulated historical data**.
