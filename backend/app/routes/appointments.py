from datetime import date
from math import ceil
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Appointment, AppointmentStatus, Doctor, Patient, User, UserRole
from app.schemas.clinical import (
    AppointmentCreate,
    AppointmentOut,
    AppointmentRescheduleRequest,
    AppointmentStatusUpdate,
)
from app.services.appointment_service import (
    book_appointment_tx,
    transition_appointment_status_tx,
)
from app.services.audit_service import log_audit_event
from app.services.notification_service import create_notification
from app.utils.dependencies import (
    get_client_ip,
    get_current_patient,
    get_current_user,
)

router = APIRouter(prefix="/api/appointments", tags=["Appointments"])


def serialize_appointment(a: Appointment) -> AppointmentOut:
    return AppointmentOut(
        id=a.id,
        appointment_code=a.appointment_code,
        patient_id=a.patient_id,
        patient_name=a.patient.full_name,
        patient_code=a.patient.patient_code,
        doctor_id=a.doctor_id,
        doctor_name=a.doctor.full_name,
        doctor_code=a.doctor.doctor_code,
        doctor_specialization=a.doctor.specialization,
        department_id=a.department_id,
        department_name=a.department.name,
        appointment_date=a.appointment_date,
        start_time=a.start_time,
        end_time=a.end_time,
        status=a.status,
        reason=a.reason,
        reschedule_requested=a.reschedule_requested,
        reschedule_note=a.reschedule_note,
        cancellation_reason=a.cancellation_reason,
        has_medical_record=a.medical_record is not None,
        has_prescription=len(a.prescriptions) > 0,
        created_at=a.created_at,
        updated_at=a.updated_at,
    )


@router.post("", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
def book_appointment(
    payload: AppointmentCreate,
    request: Request,
    patient: Patient = Depends(get_current_patient),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appointment = book_appointment_tx(
        db,
        patient=patient,
        doctor_id=payload.doctor_id,
        appointment_date=payload.appointment_date,
        start_time=payload.start_time,
        reason=payload.reason,
        actor=current_user,
        ip_address=get_client_ip(request),
    )
    return serialize_appointment(appointment)


@router.get("")
def list_appointments(
    status_filter: Optional[AppointmentStatus] = Query(None, alias="status"),
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    department_id: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=1, le=100),
    sort_dir: str = Query("desc"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Appointment)

    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found.")
        query = query.filter(Appointment.patient_id == patient.id)
    elif current_user.role == UserRole.DOCTOR:
        doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        if not doctor:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found.")
        query = query.filter(Appointment.doctor_id == doctor.id)

    if status_filter:
        query = query.filter(Appointment.status == status_filter)
    if date_from:
        query = query.filter(Appointment.appointment_date >= date_from)
    if date_to:
        query = query.filter(Appointment.appointment_date <= date_to)
    if department_id:
        query = query.filter(Appointment.department_id == department_id)
    if search:
        like = f"%{search.strip()}%"
        query = (
            query.join(Patient, Patient.id == Appointment.patient_id)
            .join(Doctor, Doctor.id == Appointment.doctor_id)
            .filter(
                (Appointment.appointment_code.ilike(like))
                | (Patient.full_name.ilike(like))
                | (Doctor.full_name.ilike(like))
                | (Appointment.reason.ilike(like))
            )
        )

    total = query.count()
    order_clause = (
        (Appointment.appointment_date.asc(), Appointment.start_time.asc())
        if sort_dir.lower() == "asc"
        else (Appointment.appointment_date.desc(), Appointment.start_time.desc())
    )
    items = (
        query.order_by(*order_clause)
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return {
        "items": [serialize_appointment(a) for a in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, ceil(total / page_size)),
    }


@router.get("/{appointment_id}", response_model=AppointmentOut)
def get_appointment(
    appointment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appointment = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appointment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found.")

    if current_user.role == UserRole.PATIENT:
        if not current_user.patient_profile or appointment.patient_id != current_user.patient_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    elif current_user.role == UserRole.DOCTOR:
        if not current_user.doctor_profile or appointment.doctor_id != current_user.doctor_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    return serialize_appointment(appointment)


@router.patch("/{appointment_id}/status", response_model=AppointmentOut)
def update_appointment_status(
    appointment_id: int,
    payload: AppointmentStatusUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appointment = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appointment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found.")

    # Role-based authorization on specific status transitions
    if current_user.role == UserRole.PATIENT:
        if not current_user.patient_profile or appointment.patient_id != current_user.patient_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You cannot modify another patient's appointment.")
        if payload.status != AppointmentStatus.CANCELLED:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Patients can only cancel their appointments.")
    elif current_user.role == UserRole.DOCTOR:
        if not current_user.doctor_profile or appointment.doctor_id != current_user.doctor_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only manage your own assigned appointments.")
        if payload.status not in {
            AppointmentStatus.CONFIRMED,
            AppointmentStatus.REJECTED,
            AppointmentStatus.COMPLETED,
            AppointmentStatus.NO_SHOW,
            AppointmentStatus.CANCELLED,
        }:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid status action for doctor.")

    updated = transition_appointment_status_tx(
        db,
        appointment_id=appointment_id,
        new_status=payload.status,
        actor=current_user,
        note=payload.note,
        ip_address=get_client_ip(request),
    )
    return serialize_appointment(updated)


@router.post("/{appointment_id}/reschedule-request", response_model=AppointmentOut)
def request_reschedule(
    appointment_id: int,
    payload: AppointmentRescheduleRequest,
    request: Request,
    patient: Patient = Depends(get_current_patient),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appointment = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appointment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found.")
    if appointment.patient_id != patient.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You cannot modify another patient's appointment.")
    if appointment.status not in (AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Rescheduling can only be requested for pending or confirmed appointments.",
        )

    appointment.reschedule_requested = True
    appointment.reschedule_note = payload.reschedule_note.strip()

    create_notification(
        db,
        recipient_user_id=appointment.doctor.user_id,
        notification_type="RESCHEDULE_REQUESTED",
        title="Reschedule Requested",
        message=f"{patient.full_name} requested to reschedule {appointment.appointment_code}: {appointment.reschedule_note}",
        related_entity_type="appointment",
        related_entity_id=appointment.id,
    )
    log_audit_event(
        db,
        actor=current_user,
        action="APPOINTMENT_RESCHEDULE_REQUESTED",
        entity_type="appointment",
        entity_id=appointment.id,
        details=appointment.reschedule_note,
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(appointment)
    return serialize_appointment(appointment)
