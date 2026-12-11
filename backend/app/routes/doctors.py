from datetime import date
from math import ceil
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import (
    Appointment,
    AppointmentStatus,
    Department,
    Doctor,
    DoctorSchedule,
    MedicalRecord,
    MedicalReport,
    Patient,
    Prescription,
    User,
)
from app.schemas.users import (
    DoctorOut,
    DoctorScheduleBulkUpdate,
    DoctorScheduleOut,
    DoctorUpdate,
)
from app.services.appointment_service import get_doctor_available_slots
from app.services.audit_service import log_audit_event
from app.services.authz_service import is_doctor_authorized_for_patient
from app.utils.dependencies import get_client_ip, get_current_doctor, get_current_user

router = APIRouter(prefix="/api/doctors", tags=["Doctors"])


def serialize_doctor(doc: Doctor) -> DoctorOut:
    schedules = sorted(doc.schedules or [], key=lambda s: s.day_of_week)
    return DoctorOut(
        id=doc.id,
        user_id=doc.user_id,
        doctor_code=doc.doctor_code,
        department_id=doc.department_id,
        department_name=doc.department.name if doc.department else None,
        email=doc.user.email if doc.user else None,
        is_active=doc.user.is_active if doc.user else None,
        full_name=doc.full_name,
        qualification=doc.qualification,
        specialization=doc.specialization,
        experience_years=doc.experience_years,
        consultation_fee=doc.consultation_fee,
        phone=doc.phone,
        bio=doc.bio,
        is_available=doc.is_available,
        schedules=[DoctorScheduleOut.model_validate(s) for s in schedules],
        created_at=doc.created_at,
    )


@router.get("")
def list_doctors(
    search: Optional[str] = Query(None),
    department_id: Optional[int] = Query(None),
    available_only: bool = Query(False),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
    sort_by: str = Query("full_name"),
    sort_dir: str = Query("asc"),
    db: Session = Depends(get_db),
):
    query = db.query(Doctor).join(User, User.id == Doctor.user_id).filter(User.is_active == True)
    if department_id:
        query = query.filter(Doctor.department_id == department_id)
    if available_only:
        query = query.filter(Doctor.is_available == True)
    if search:
        like = f"%{search.strip()}%"
        query = query.filter(
            (Doctor.full_name.ilike(like))
            | (Doctor.specialization.ilike(like))
            | (Doctor.qualification.ilike(like))
        )

    sort_col = {
        "full_name": Doctor.full_name,
        "experience_years": Doctor.experience_years,
        "consultation_fee": Doctor.consultation_fee,
        "created_at": Doctor.created_at,
    }.get(sort_by, Doctor.full_name)
    order_expr = sort_col.desc() if sort_dir.lower() == "desc" else sort_col.asc()

    total = query.count()
    doctors = (
        query.order_by(order_expr)
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return {
        "items": [serialize_doctor(d) for d in doctors],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, ceil(total / page_size)),
    }


@router.get("/me/dashboard")
def get_doctor_dashboard(
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    today = date.today()
    todays_appointments = (
        db.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date == today,
            Appointment.status.in_([AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED]),
        )
        .order_by(Appointment.start_time.asc())
        .all()
    )
    pending_count = (
        db.query(Appointment)
        .filter(Appointment.doctor_id == doctor.id, Appointment.status == AppointmentStatus.PENDING)
        .count()
    )
    completed_count = (
        db.query(Appointment)
        .filter(Appointment.doctor_id == doctor.id, Appointment.status == AppointmentStatus.COMPLETED)
        .count()
    )
    total_patients = (
        db.query(func.count(func.distinct(Appointment.patient_id)))
        .filter(
            Appointment.doctor_id == doctor.id,
            Appointment.status.in_(
                [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED, AppointmentStatus.NO_SHOW]
            ),
        )
        .scalar()
        or 0
    )

    pending_requests = (
        db.query(Appointment)
        .filter(Appointment.doctor_id == doctor.id, Appointment.status == AppointmentStatus.PENDING)
        .order_by(Appointment.appointment_date.asc(), Appointment.start_time.asc())
        .limit(6)
        .all()
    )

    return {
        "doctor": serialize_doctor(doctor),
        "stats": {
            "todays_appointments": len(todays_appointments),
            "pending_appointments": pending_count,
            "completed_consultations": completed_count,
            "total_assigned_patients": total_patients,
        },
        "todays_schedule": [
            {
                "id": a.id,
                "appointment_code": a.appointment_code,
                "patient_id": a.patient_id,
                "patient_name": a.patient.full_name,
                "patient_code": a.patient.patient_code,
                "start_time": a.start_time.strftime("%H:%M"),
                "end_time": a.end_time.strftime("%H:%M"),
                "status": a.status.value,
                "reason": a.reason,
            }
            for a in todays_appointments
        ],
        "pending_requests": [
            {
                "id": a.id,
                "appointment_code": a.appointment_code,
                "patient_id": a.patient_id,
                "patient_name": a.patient.full_name,
                "patient_code": a.patient.patient_code,
                "appointment_date": a.appointment_date.isoformat(),
                "start_time": a.start_time.strftime("%H:%M"),
                "end_time": a.end_time.strftime("%H:%M"),
                "reason": a.reason,
            }
            for a in pending_requests
        ],
    }


@router.get("/me/profile", response_model=DoctorOut)
def get_my_doctor_profile(doctor: Doctor = Depends(get_current_doctor)):
    return serialize_doctor(doctor)


@router.put("/me/profile", response_model=DoctorOut)
def update_my_doctor_profile(
    payload: DoctorUpdate,
    request: Request,
    doctor: Doctor = Depends(get_current_doctor),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        doctor.full_name = payload.full_name.strip()
    if payload.qualification is not None:
        doctor.qualification = payload.qualification.strip()
    if payload.specialization is not None:
        doctor.specialization = payload.specialization.strip()
    if payload.experience_years is not None:
        doctor.experience_years = payload.experience_years
    if payload.consultation_fee is not None:
        doctor.consultation_fee = payload.consultation_fee
    if payload.phone is not None:
        doctor.phone = payload.phone.strip() or None
    if payload.bio is not None:
        doctor.bio = payload.bio.strip() or None
    if payload.is_available is not None:
        doctor.is_available = payload.is_available
    if payload.department_id is not None:
        dept = db.query(Department).filter(Department.id == payload.department_id, Department.is_active == True).first()
        if not dept:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found or inactive.")
        doctor.department_id = payload.department_id

    log_audit_event(
        db,
        actor=current_user,
        action="DOCTOR_PROFILE_UPDATED",
        entity_type="doctor",
        entity_id=doctor.id,
        details="Doctor updated profile",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(doctor)
    return serialize_doctor(doctor)


@router.get("/me/schedule", response_model=List[DoctorScheduleOut])
def get_my_schedule(doctor: Doctor = Depends(get_current_doctor), db: Session = Depends(get_db)):
    rows = (
        db.query(DoctorSchedule)
        .filter(DoctorSchedule.doctor_id == doctor.id)
        .order_by(DoctorSchedule.day_of_week.asc())
        .all()
    )
    return [DoctorScheduleOut.model_validate(r) for r in rows]


@router.put("/me/schedule", response_model=List[DoctorScheduleOut])
def update_my_schedule(
    payload: DoctorScheduleBulkUpdate,
    request: Request,
    doctor: Doctor = Depends(get_current_doctor),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    seen_days = set()
    for item in payload.schedules:
        if item.day_of_week in seen_days:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Duplicate weekday in schedule payload.")
        seen_days.add(item.day_of_week)

    existing_map = {
        s.day_of_week: s
        for s in db.query(DoctorSchedule).filter(DoctorSchedule.doctor_id == doctor.id).all()
    }

    for item in payload.schedules:
        if item.day_of_week in existing_map:
            sched = existing_map[item.day_of_week]
            sched.start_time = item.start_time
            sched.end_time = item.end_time
            sched.slot_duration_minutes = item.slot_duration_minutes
            sched.is_active = item.is_active
        else:
            db.add(
                DoctorSchedule(
                    doctor_id=doctor.id,
                    day_of_week=item.day_of_week,
                    start_time=item.start_time,
                    end_time=item.end_time,
                    slot_duration_minutes=item.slot_duration_minutes,
                    is_active=item.is_active,
                )
            )

    log_audit_event(
        db,
        actor=current_user,
        action="DOCTOR_SCHEDULE_UPDATED",
        entity_type="doctor",
        entity_id=doctor.id,
        details=f"Updated weekly schedule ({len(payload.schedules)} days)",
        ip_address=get_client_ip(request),
    )
    db.commit()

    rows = (
        db.query(DoctorSchedule)
        .filter(DoctorSchedule.doctor_id == doctor.id)
        .order_by(DoctorSchedule.day_of_week.asc())
        .all()
    )
    return [DoctorScheduleOut.model_validate(r) for r in rows]


@router.get("/me/patients")
def get_my_authorized_patients(
    search: Optional[str] = Query(None),
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    patient_ids_q = (
        db.query(Appointment.patient_id)
        .filter(
            Appointment.doctor_id == doctor.id,
            Appointment.status.in_(
                [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED, AppointmentStatus.NO_SHOW]
            ),
        )
        .distinct()
    )
    query = db.query(Patient).filter(Patient.id.in_(patient_ids_q))
    if search:
        like = f"%{search.strip()}%"
        query = query.filter((Patient.full_name.ilike(like)) | (Patient.patient_code.ilike(like)))

    patients = query.order_by(Patient.full_name.asc()).all()
    return [
        {
            "id": p.id,
            "patient_code": p.patient_code,
            "full_name": p.full_name,
            "email": p.user.email if p.user else None,
            "phone": p.phone,
            "date_of_birth": p.date_of_birth.isoformat() if p.date_of_birth else None,
            "gender": p.gender.value if p.gender else None,
            "blood_group": p.blood_group,
        }
        for p in patients
    ]


@router.get("/me/patients/{patient_id}")
def get_authorized_patient_details(
    patient_id: int,
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    if not is_doctor_authorized_for_patient(db, doctor.id, patient_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access this patient's records.",
        )

    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found.")

    appointments = (
        db.query(Appointment)
        .filter(Appointment.patient_id == patient.id, Appointment.doctor_id == doctor.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.start_time.desc())
        .all()
    )
    records = (
        db.query(MedicalRecord)
        .filter(MedicalRecord.patient_id == patient.id)
        .order_by(MedicalRecord.consultation_date.desc())
        .all()
    )
    prescriptions = (
        db.query(Prescription)
        .filter(Prescription.patient_id == patient.id)
        .order_by(Prescription.consultation_date.desc())
        .all()
    )
    reports = (
        db.query(MedicalReport)
        .filter(MedicalReport.patient_id == patient.id)
        .order_by(MedicalReport.upload_date.desc())
        .all()
    )

    return {
        "patient": {
            "id": patient.id,
            "patient_code": patient.patient_code,
            "full_name": patient.full_name,
            "email": patient.user.email if patient.user else None,
            "phone": patient.phone,
            "date_of_birth": patient.date_of_birth.isoformat() if patient.date_of_birth else None,
            "gender": patient.gender.value if patient.gender else None,
            "blood_group": patient.blood_group,
            "address": patient.address,
            "emergency_contact_name": patient.emergency_contact_name,
            "emergency_contact_phone": patient.emergency_contact_phone,
        },
        "appointments": [
            {
                "id": a.id,
                "appointment_code": a.appointment_code,
                "appointment_date": a.appointment_date.isoformat(),
                "start_time": a.start_time.strftime("%H:%M"),
                "end_time": a.end_time.strftime("%H:%M"),
                "status": a.status.value,
                "reason": a.reason,
            }
            for a in appointments
        ],
        "medical_records": [
            {
                "id": r.id,
                "record_code": r.record_code,
                "doctor_name": r.doctor.full_name,
                "consultation_date": r.consultation_date.isoformat(),
                "diagnosis": r.diagnosis,
                "consultation_notes": r.consultation_notes,
                "observations": r.observations,
                "vitals_bp": r.vitals_bp,
                "vitals_hr": r.vitals_hr,
                "vitals_temp": r.vitals_temp,
            }
            for r in records
        ],
        "prescriptions": [
            {
                "id": p.id,
                "prescription_code": p.prescription_code,
                "doctor_name": p.doctor.full_name,
                "consultation_date": p.consultation_date.isoformat(),
                "additional_notes": p.additional_notes,
                "items": [
                    {
                        "id": it.id,
                        "medicine_name": it.medicine_name,
                        "dosage": it.dosage,
                        "frequency": it.frequency,
                        "duration": it.duration,
                        "instructions": it.instructions,
                    }
                    for it in p.items
                ],
            }
            for p in prescriptions
        ],
        "reports": [
            {
                "id": rep.id,
                "report_code": rep.report_code,
                "title": rep.title,
                "category": rep.category,
                "original_filename": rep.original_filename,
                "upload_date": rep.upload_date.isoformat(),
                "file_size_bytes": rep.file_size_bytes,
            }
            for rep in reports
        ],
    }


@router.get("/{doctor_id}", response_model=DoctorOut)
def get_doctor_by_id(doctor_id: int, db: Session = Depends(get_db)):
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor or not doctor.user.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found.")
    return serialize_doctor(doctor)


@router.get("/{doctor_id}/slots")
def get_available_slots_for_doctor(
    doctor_id: int,
    target_date: date = Query(...),
    db: Session = Depends(get_db),
):
    return get_doctor_available_slots(db, doctor_id, target_date)
