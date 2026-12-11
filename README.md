# MediTrack – Smart Healthcare Management System

MediTrack is a full-stack healthcare operations and clinical management platform connecting **Patients**, **Doctors**, and **Hospital Administrators** in a single clinic or hospital setting.

> **Disclaimer:** This project uses synthetic fictional patient and clinician data for software engineering demonstration purposes. It is not clinically certified or intended for live medical diagnosis or emergency dispatch.

---

## 1. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18 (Vite), JavaScript, Tailwind CSS, React Router DOM, Axios, Recharts, Lucide React |
| **Backend** | Python, FastAPI, SQLAlchemy 2.0 ORM, Pydantic v2, PyJWT, Argon2 (`argon2-cffi`), PyMuPDF (`fitz`), ReportLab, Python Multipart |
| **Database** | MySQL 8 (MySQL Workbench compatible `meditrack_schema.sql`), PyMySQL driver |

---

## 2. Folder Structure

```text
MediTrack/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── init_db.py
│   ├── seed.py
│   ├── meditrack_schema.sql
│   ├── requirements.txt
│   ├── storage/
│   │   └── medical_reports/
│   ├── tests/
│   │   └── test_api.py
│   └── app/
│       ├── main.py
│       ├── config.py
│       ├── database.py
│       ├── ai/
│       │   ├── health_assistant.py
│       │   ├── report_summarizer.py
│       │   └── slot_recommender.py
│       ├── models/
│       │   ├── enums.py
│       │   ├── user.py
│       │   ├── clinical.py
│       │   └── system.py
│       ├── schemas/
│       │   ├── auth.py
│       │   ├── users.py
│       │   ├── clinical.py
│       │   └── system.py
│       ├── services/
│       │   ├── appointment_service.py
│       │   ├── audit_service.py
│       │   ├── authz_service.py
│       │   └── notification_service.py
│       ├── routes/
│       │   ├── auth.py
│       │   ├── departments.py
│       │   ├── patients.py
│       │   ├── doctors.py
│       │   ├── appointments.py
│       │   ├── medical_records.py
│       │   ├── prescriptions.py
│       │   ├── reports.py
│       │   ├── notifications.py
│       │   ├── admin.py
│       │   └── ai_routes.py
│       └── utils/
│           ├── code_generator.py
│           ├── dependencies.py
│           ├── file_storage.py
│           ├── pdf_generator.py
│           └── security.py
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── api/client.js
        ├── context/AuthContext.jsx
        ├── components/
        │   ├── ProtectedRoute.jsx
        │   ├── layout/
        │   └── ui/
        └── pages/
            ├── public/
            ├── shared/
            ├── patient/
            ├── doctor/
            └── admin/
```

---

## 3. Database ER Diagram (`meditrack_db`)

```mermaid
erDiagram
    users ||--o| patients : "has profile"
    users ||--o| doctors : "has profile"
    users ||--o{ notifications : "receives"
    users ||--o{ audit_logs : "performs"
    departments ||--o{ doctors : "employs"
    doctors ||--o{ doctor_schedules : "configures"
    patients ||--o{ appointments : "books"
    doctors ||--o{ appointments : "attends"
    departments ||--o{ appointments : "categorizes"
    appointments ||--o| medical_records : "produces"
    appointments ||--o{ prescriptions : "generates"
    prescriptions ||--o{ prescription_items : "contains"
    patients ||--o{ medical_reports : "owns"
    appointments ||--o{ medical_reports : "links"
```

---

## 4. Core Features & Security

- **Authentication & RBAC:** Patient registration, JWT bearer login across all 3 roles (`PATIENT`, `DOCTOR`, `ADMIN`), Argon2 password hashing, backend role guards, and no public admin registration (seeded securely via `seed.py`).
- **Transactional Appointment Scheduling:** Slot generation from weekly `doctor_schedules`, overlap prevention (`SELECT ... FOR UPDATE`), duplicate booking checks, past-date/past-time rejection, and enforced status transition rules (`PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`, `REJECTED`).
- **Clinical Records & Digital Prescriptions:** Authorized doctor-only consultation records and multi-item digital prescriptions downloadable as generated PDFs via ReportLab.
- **Protected Medical Report Uploads:** PDF signature & size validation (`10 MB` max), protected disk storage outside static web roots, authenticated download authorization checks, and automatic `PyMuPDF` text extraction for future AI integration.
- **Admin Analytics & Audit Trail:** Database-computed KPIs and Recharts visualizations (14-day trends, department load, status distribution, 6-month activity), user activation toggles, system announcements, and immutable `audit_logs`.
- **Modular Future AI Hooks (`backend/app/ai/`):** Isolated Healthcare Information Assistant (with clinical guardrails), Report Summarizer PII-redaction preview, and Smart Slot Recommender.

---

## 5. API Overview

Interactive Swagger UI is available at `http://127.0.0.1:8000/docs` when the backend is running.

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password`
- **Departments:** `GET /api/departments`, `POST /api/departments`, `PUT /api/departments/{id}`
- **Patients:** `GET/PUT /api/patients/me/profile`, `GET /api/patients/me/dashboard`
- **Doctors:** `GET /api/doctors`, `GET /api/doctors/{id}`, `GET /api/doctors/{id}/slots`, `GET/PUT /api/doctors/me/profile`, `GET/PUT /api/doctors/me/schedule`, `GET /api/doctors/me/dashboard`, `GET /api/doctors/me/patients/{patient_id}`
- **Appointments:** `POST /api/appointments`, `GET /api/appointments`, `GET /api/appointments/{id}`, `PATCH /api/appointments/{id}/status`, `POST /api/appointments/{id}/reschedule-request`
- **Medical Records:** `POST /api/medical-records`, `PUT /api/medical-records/{id}`, `GET /api/medical-records`
- **Prescriptions:** `POST /api/prescriptions`, `PUT /api/prescriptions/{id}`, `GET /api/prescriptions`, `GET /api/prescriptions/{id}/pdf`
- **Medical Reports:** `POST /api/reports/upload`, `GET /api/reports`, `GET /api/reports/{id}/download`, `DELETE /api/reports/{id}`
- **Notifications:** `GET /api/notifications`, `PATCH /api/notifications/{id}/read`, `PATCH /api/notifications/read-all`
- **Admin:** `GET /api/admin/dashboard`, `GET/POST/PUT /api/admin/patients`, `GET/POST/PUT /api/admin/doctors`, `GET /api/admin/schedules`, `PUT /api/admin/doctors/{id}/schedule`, `PATCH /api/admin/users/{user_id}/activation`, `GET/POST /api/admin/notifications`, `GET /api/admin/audit-logs`
- **AI Hooks:** `GET /api/ai/status`, `POST /api/ai/assistant`, `GET /api/ai/recommend-slots`, `GET /api/ai/reports/{report_id}/summary-preview`

---

## 6. Installation & Setup Guide

### Prerequisites
- Python 3.10+
- Node.js 18+ and npm
- MySQL Server 8.0+ (and MySQL Workbench if desired)

### Step 1: Database Setup (MySQL 8)
Option A — Using MySQL Workbench:
1. Open `backend/meditrack_schema.sql` in MySQL Workbench and execute the script to create `meditrack_db` and all 12 tables.

Option B — Automatic initialization via Python:
- `backend/init_db.py` and `backend/seed.py` automatically create `meditrack_db` and all tables if your MySQL credentials are configured in `backend/.env`.

### Step 2: Backend Configuration & Startup
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # On Linux/macOS: cp .env.example .env
```
Edit `backend/.env` and set your MySQL password (`DB_PASSWORD`) and a secure `JWT_SECRET_KEY`.

Seed the database with the initial Administrator and fictional sample clinic data:
```bash
python seed.py
```

Start the FastAPI backend:
```bash
uvicorn app.main:app --reload --port 8000
```

Run backend tests:
```bash
pytest -v
```

### Step 3: Frontend Configuration & Startup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 7. Seeded Demo Credentials (Fictional Data)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Administrator** | `admin@meditrack.demo` | `Admin@MediTrack2026` |
| **Doctor (Cardiology)** | `elena.vance@meditrack.demo` | `Demo@MediTrack2026` |
| **Doctor (Neurology)** | `marcus.sterling@meditrack.demo` | `Demo@MediTrack2026` |
| **Doctor (General Medicine)** | `priya.nair@meditrack.demo` | `Demo@MediTrack2026` |
| **Patient** | `jordan.taylor@meditrack.demo` | `Demo@MediTrack2026` |
| **Patient** | `maya.lin@meditrack.demo` | `Demo@MediTrack2026` |

*(You can override default seeded passwords via `SEED_ADMIN_PASSWORD` and `SEED_DEMO_PASSWORD` environment variables before running `python seed.py`.)*
