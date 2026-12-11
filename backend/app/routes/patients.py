from datetime import date
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import (
    Appointment,
    AppointmentStatus,
    Notification,
    Patient,
    Prescription,
    User,
)
from app.schemas.users import PatientOut, PatientProfileUpdate
from app.services.audit_service import log_audit_event
from app.utils.dependencies import get_client_ip, get_current_patient, get_current_user

router = APIRouter(prefix="/api/patients", tags=["Patients"])


def serialize_patient(patient: Patient) -> PatientOut:
    return PatientOut(
        id=patient.id,
        user_id=patient.user_id,
        patient_code=patient.patient_code,
        email=patient.user.email if patient.user else None,
        is_active=patient.user.is_active if patient.user else None,
        full_name=patient.full_name,
        phone=patient.phone,
        date_of_birth=patient.date_of_birth,
        gender=patient.gender,
        blood_group=patient.blood_group,
        address=patient.address,
        emergency_contact_name=patient.emergency_contact_name,
        emergency_contact_phone=patient.emergency_contact_phone,
        created_at=patient.created_at,
    )


@router.get("/me/profile", response_model=PatientOut)
def get_my_profile(patient: Patient = Depends(get_current_patient)):
    return serialize_patient(patient)


@router.put("/me/profile", response_model=PatientOut)
def update_my_profile(
    payload: PatientProfileUpdate,
    request: Request,
    patient: Patient = Depends(get_current_patient),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        patient.full_name = payload.full_name.strip()
    if payload.phone is not None:
        patient.phone = payload.phone.strip() or None
    if payload.date_of_birth is not None:
        patient.date_of_birth = payload.date_of_birth
    if payload.gender is not None:
        patient.gender = payload.gender
    if payload.blood_group is not None:
        patient.blood_group = payload.blood_group.strip().upper() or None
    if payload.address is not None:
        patient.address = payload.address.strip() or None
    if payload.emergency_contact_name is not None:
        patient.emergency_contact_name = payload.emergency_contact_name.strip() or None
    if payload.emergency_contact_phone is not None:
        patient.emergency_contact_phone = payload.emergency_contact_phone.strip() or None

    log_audit_event(
        db,
        actor=current_user,
        action="PATIENT_PROFILE_UPDATED",
        entity_type="patient",
        entity_id=patient.id,
        details="Patient updated profile information",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(patient)
    return serialize_patient(patient)


@router.get("/me/dashboard")
def get_patient_dashboard(
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    today = date.today()
    total_appointments = db.query(Appointment).filter(Appointment.patient_id == patient.id).count()
    upcoming_appointments_q = (
        db.query(Appointment)
        .filter(
            Appointment.patient_id == patient.id,
            Appointment.appointment_date >= today,
            Appointment.status.in_([AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]),
        )
        .order_by(Appointment.appointment_date.asc(), Appointment.start_time.asc())
    )
    upcoming_count = upcoming_appointments_q.count()
    upcoming_list = upcoming_appointments_q.limit(5).all()

    completed_count = (
        db.query(Appointment)
        .filter(
            Appointment.patient_id == patient.id,
            Appointment.status == AppointmentStatus.COMPLETED,
        )
        .count()
    )
    prescription_count = db.query(Prescription).filter(Prescription.patient_id == patient.id).count()
    recent_prescriptions = (
        db.query(Prescription)
        .filter(Prescription.patient_id == patient.id)
        .order_by(Prescription.consultation_date.desc(), Prescription.created_at.desc())
        .limit(4)
        .all()
    )
    recent_appointments = (
        db.query(Appointment)
        .filter(Appointment.patient_id == patient.id)
        .order_by(Appointment.updated_at.desc())
        .limit(5)
        .all()
    )
    notifications = (
        db.query(Notification)
        .filter(Notification.recipient_user_id == patient.user_id)
        .order_by(Notification.created_at.desc())
        .limit(5)
        .all()
    )

    return {
        "patient": serialize_patient(patient),
        "stats": {
            "total_appointments": total_appointments,
            "upcoming_appointments": upcoming_count,
            "completed_appointments": completed_count,
            "available_prescriptions": prescription_count,
        },
        "upcoming_appointments": [
            {
                "id": a.id,
                "appointment_code": a.appointment_code,
                "doctor_id": a.doctor_id,
                "doctor_name": a.doctor.full_name,
                "doctor_specialization": a.doctor.specialization,
                "department_name": a.department.name,
                "appointment_date": a.appointment_date.isoformat(),
                "start_time": a.start_time.strftime("%H:%M"),
                "end_time": a.end_time.strftime("%H:%M"),
                "status": a.status.value,
                "reason": a.reason,
            }
            for a in upcoming_list
        ],
        "recent_prescriptions": [
            {
                "id": p.id,
                "prescription_code": p.prescription_code,
                "doctor_name": p.doctor.full_name,
                "consultation_date": p.consultation_date.isoformat(),
                "items_count": len(p.items),
            }
            for p in recent_prescriptions
        ],
        "recent_activity": [
            {
                "id": a.id,
                "appointment_code": a.appointment_code,
                "doctor_name": a.doctor.full_name,
                "appointment_date": a.appointment_date.isoformat(),
                "status": a.status.value,
                "updated_at": a.updated_at.isoformat(),
            }
            for a in recent_appointments
        ],
        "notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "notification_type": n.notification_type,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
            }
            for n in notifications
        ],
    }
