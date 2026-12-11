from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from app.config import get_settings
from app.routes import (
    admin,
    ai_routes,
    appointments,
    auth,
    departments,
    doctors,
    medical_records,
    notifications,
    patients,
    prescriptions,
    reports,
)

settings = get_settings()

app = FastAPI(
    title="MediTrack – Smart Healthcare Management System API",
    description=(
        "REST API for MediTrack connecting Patients, Doctors, and Hospital Administrators. "
        "Includes JWT authentication, Argon2 hashing, transactional appointment scheduling, "
        "medical records, digital PDF prescriptions, protected medical report uploads, notifications, and audit logs."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(request: Request, exc: SQLAlchemyError):
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "A database error occurred while processing your request."},
    )


@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "healthy", "service": settings.APP_NAME}


app.include_router(auth.router)
app.include_router(departments.router)
app.include_router(patients.router)
app.include_router(doctors.router)
app.include_router(appointments.router)
app.include_router(medical_records.router)
app.include_router(prescriptions.router)
app.include_router(reports.router)
app.include_router(notifications.router)
app.include_router(admin.router)
app.include_router(ai_routes.router)
