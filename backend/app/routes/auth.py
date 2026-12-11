from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Patient, User, UserRole
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    PatientRegisterRequest,
    TokenResponse,
    UserSummary,
)
from app.services.audit_service import log_audit_event
from app.services.notification_service import create_notification
from app.utils.code_generator import generate_entity_code
from app.utils.dependencies import get_client_ip, get_current_user
from app.utils.security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _build_user_summary(user: User) -> UserSummary:
    full_name = "System Administrator"
    profile_id = None
    code = None
    if user.role == UserRole.PATIENT and user.patient_profile:
        full_name = user.patient_profile.full_name
        profile_id = user.patient_profile.id
        code = user.patient_profile.patient_code
    elif user.role == UserRole.DOCTOR and user.doctor_profile:
        full_name = user.doctor_profile.full_name
        profile_id = user.doctor_profile.id
        code = user.doctor_profile.doctor_code

    return UserSummary(
        id=user.id,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
        full_name=full_name,
        profile_id=profile_id,
        code=code,
        created_at=user.created_at,
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_patient(
    payload: PatientRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    email_normalized = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == email_normalized).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    user = User(
        email=email_normalized,
        password_hash=hash_password(payload.password),
        role=UserRole.PATIENT,
        is_active=True,
    )
    db.add(user)
    db.flush()

    patient = Patient(
        user_id=user.id,
        patient_code=generate_entity_code("PAT"),
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip() if payload.phone else None,
        date_of_birth=payload.date_of_birth,
        gender=payload.gender,
        blood_group=payload.blood_group.strip().upper() if payload.blood_group else None,
        address=payload.address.strip() if payload.address else None,
        emergency_contact_name=payload.emergency_contact_name.strip() if payload.emergency_contact_name else None,
        emergency_contact_phone=payload.emergency_contact_phone.strip() if payload.emergency_contact_phone else None,
    )
    db.add(patient)
    db.flush()

    create_notification(
        db,
        recipient_user_id=user.id,
        notification_type="WELCOME",
        title="Welcome to MediTrack",
        message=f"Hello {patient.full_name}, your patient account ({patient.patient_code}) is ready. You can now search doctors and book appointments.",
    )
    log_audit_event(
        db,
        actor=user,
        action="PATIENT_REGISTERED",
        entity_type="patient",
        entity_id=patient.id,
        details=f"Registered patient {patient.patient_code}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=str(user.id), role=user.role.value)
    return TokenResponse(access_token=token, user=_build_user_summary(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    email_normalized = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email_normalized).first()
    if not user or not verify_password(payload.password, user.password_hash):
        log_audit_event(
            db,
            actor_email=email_normalized,
            actor_role="UNKNOWN",
            action="LOGIN_FAILED",
            entity_type="user",
            details="Invalid email or password",
            ip_address=get_client_ip(request),
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is currently deactivated. Contact the hospital administrator.",
        )

    log_audit_event(
        db,
        actor=user,
        action="LOGIN_SUCCESS",
        entity_type="user",
        entity_id=user.id,
        details=f"Logged in as {user.role.value}",
        ip_address=get_client_ip(request),
    )
    db.commit()

    token = create_access_token(subject=str(user.id), role=user.role.value)
    return TokenResponse(access_token=token, user=_build_user_summary(user))


@router.post("/logout")
def logout(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    log_audit_event(
        db,
        actor=current_user,
        action="LOGOUT",
        entity_type="user",
        entity_id=current_user.id,
        details="User logged out",
        ip_address=get_client_ip(request),
    )
    db.commit()
    return {"message": "Logged out successfully."}


@router.get("/me", response_model=UserSummary)
def get_me(current_user: User = Depends(get_current_user)):
    return _build_user_summary(current_user)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect.")

    current_user.password_hash = hash_password(payload.new_password)
    log_audit_event(
        db,
        actor=current_user,
        action="PASSWORD_CHANGED",
        entity_type="user",
        entity_id=current_user.id,
        details="User changed password",
        ip_address=get_client_ip(request),
    )
    db.commit()
    return {"message": "Password updated successfully."}
