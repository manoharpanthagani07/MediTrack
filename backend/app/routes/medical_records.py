from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Appointment, AppointmentStatus, Doctor, MedicalRecord, Patient, User, UserRole
from app.schemas.clinical import MedicalRecordCreate, MedicalRecordOut, MedicalRecordUpdate
from app.services.audit_service import log_audit_event
from app.services.authz_service import is_doctor_authorized_for_patient
from app.utils.code_generator import generate_entity_code
from app.utils.dependencies import get_client_ip, get_current_doctor, get_current_user

router = APIRouter(prefix="/api/medical-records", tags=["Medical Records"])


def serialize_record(r: MedicalRecord) -> MedicalRecordOut:
    first_rx = r.prescriptions[0] if r.prescriptions else None
    return MedicalRecordOut(
        id=r.id,
        record_code=r.record_code,
        patient_id=r.patient_id,
        patient_name=r.patient.full_name,
        patient_code=r.patient.patient_code,
        doctor_id=r.doctor_id,
        doctor_name=r.doctor.full_name,
        doctor_specialization=r.doctor.specialization,
        appointment_id=r.appointment_id,
        appointment_code=r.appointment.appointment_code,
        consultation_date=r.consultation_date,
        diagnosis=r.diagnosis,
        consultation_notes=r.consultation_notes,
        observations=r.observations,
        vitals_bp=r.vitals_bp,
        vitals_hr=r.vitals_hr,
        vitals_temp=r.vitals_temp,
        prescription_id=first_rx.id if first_rx else None,
        prescription_code=first_rx.prescription_code if first_rx else None,
        created_at=r.created_at,
    )


@router.post("", response_model=MedicalRecordOut, status_code=status.HTTP_201_CREATED)
def create_medical_record(
    payload: MedicalRecordCreate,
    request: Request,
    doctor: Doctor = Depends(get_current_doctor),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appointment = db.query(Appointment).filter(Appointment.id == payload.appointment_id).first()
    if not appointment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found.")
    if appointment.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only document your own appointments.")
    if appointment.status not in (AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Medical records can only be added for confirmed or completed appointments.",
        )

    existing = db.query(MedicalRecord).filter(MedicalRecord.appointment_id == appointment.id).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A medical record already exists for this appointment. Use update instead.",
        )

    record = MedicalRecord(
        record_code=generate_entity_code("REC"),
        patient_id=appointment.patient_id,
        doctor_id=doctor.id,
        appointment_id=appointment.id,
        consultation_date=appointment.appointment_date,
        diagnosis=payload.diagnosis.strip(),
        consultation_notes=payload.consultation_notes.strip(),
        observations=payload.observations.strip() if payload.observations else None,
        vitals_bp=payload.vitals_bp.strip() if payload.vitals_bp else None,
        vitals_hr=payload.vitals_hr.strip() if payload.vitals_hr else None,
        vitals_temp=payload.vitals_temp.strip() if payload.vitals_temp else None,
    )
    db.add(record)
    db.flush()

    log_audit_event(
        db,
        actor=current_user,
        action="MEDICAL_RECORD_CREATED",
        entity_type="medical_record",
        entity_id=record.id,
        details=f"Created {record.record_code} for appointment {appointment.appointment_code}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(record)
    return serialize_record(record)


@router.put("/{record_id}", response_model=MedicalRecordOut)
def update_medical_record(
    record_id: int,
    payload: MedicalRecordUpdate,
    request: Request,
    doctor: Doctor = Depends(get_current_doctor),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.query(MedicalRecord).filter(MedicalRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medical record not found.")
    if record.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only edit your own consultation records.")

    if payload.diagnosis is not None:
        record.diagnosis = payload.diagnosis.strip()
    if payload.consultation_notes is not None:
        record.consultation_notes = payload.consultation_notes.strip()
    if payload.observations is not None:
        record.observations = payload.observations.strip() or None
    if payload.vitals_bp is not None:
        record.vitals_bp = payload.vitals_bp.strip() or None
    if payload.vitals_hr is not None:
        record.vitals_hr = payload.vitals_hr.strip() or None
    if payload.vitals_temp is not None:
        record.vitals_temp = payload.vitals_temp.strip() or None

    log_audit_event(
        db,
        actor=current_user,
        action="MEDICAL_RECORD_UPDATED",
        entity_type="medical_record",
        entity_id=record.id,
        details=f"Updated {record.record_code}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(record)
    return serialize_record(record)


@router.get("", response_model=List[MedicalRecordOut])
def list_medical_records(
    patient_id: Optional[int] = Query(None),
    appointment_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(MedicalRecord)

    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found.")
        query = query.filter(MedicalRecord.patient_id == patient.id)
    elif current_user.role == UserRole.DOCTOR:
        doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        if not doctor:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found.")
        if patient_id is not None:
            if not is_doctor_authorized_for_patient(db, doctor.id, patient_id):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this patient.")
            query = query.filter(MedicalRecord.patient_id == patient_id)
        else:
            query = query.filter(MedicalRecord.doctor_id == doctor.id)
    else:
        if patient_id is not None:
            query = query.filter(MedicalRecord.patient_id == patient_id)

    if appointment_id is not None:
        query = query.filter(MedicalRecord.appointment_id == appointment_id)

    records = query.order_by(MedicalRecord.consultation_date.desc(), MedicalRecord.created_at.desc()).all()
    return [serialize_record(r) for r in records]


@router.get("/{record_id}", response_model=MedicalRecordOut)
def get_medical_record(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.query(MedicalRecord).filter(MedicalRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medical record not found.")

    if current_user.role == UserRole.PATIENT:
        if not current_user.patient_profile or record.patient_id != current_user.patient_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    elif current_user.role == UserRole.DOCTOR:
        if not current_user.doctor_profile or not is_doctor_authorized_for_patient(db, current_user.doctor_profile.id, record.patient_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    return serialize_record(record)
