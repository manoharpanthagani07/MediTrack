from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import (
    Appointment,
    AppointmentStatus,
    Doctor,
    MedicalRecord,
    Patient,
    Prescription,
    PrescriptionItem,
    User,
    UserRole,
)
from app.schemas.clinical import (
    PrescriptionCreate,
    PrescriptionItemOut,
    PrescriptionOut,
    PrescriptionUpdate,
)
from app.services.audit_service import log_audit_event
from app.services.authz_service import is_doctor_authorized_for_patient
from app.services.notification_service import create_notification
from app.utils.code_generator import generate_entity_code
from app.utils.dependencies import get_client_ip, get_current_doctor, get_current_user
from app.utils.pdf_generator import generate_prescription_pdf

router = APIRouter(prefix="/api/prescriptions", tags=["Prescriptions"])


def serialize_prescription(p: Prescription) -> PrescriptionOut:
    return PrescriptionOut(
        id=p.id,
        prescription_code=p.prescription_code,
        patient_id=p.patient_id,
        patient_name=p.patient.full_name,
        patient_code=p.patient.patient_code,
        doctor_id=p.doctor_id,
        doctor_name=p.doctor.full_name,
        doctor_qualification=p.doctor.qualification,
        department_name=p.doctor.department.name if p.doctor.department else "",
        appointment_id=p.appointment_id,
        appointment_code=p.appointment.appointment_code,
        medical_record_id=p.medical_record_id,
        consultation_date=p.consultation_date,
        additional_notes=p.additional_notes,
        items=[PrescriptionItemOut.model_validate(it) for it in p.items],
        created_at=p.created_at,
    )


@router.post("", response_model=PrescriptionOut, status_code=status.HTTP_201_CREATED)
def create_prescription(
    payload: PrescriptionCreate,
    request: Request,
    doctor: Doctor = Depends(get_current_doctor),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appointment = db.query(Appointment).filter(Appointment.id == payload.appointment_id).first()
    if not appointment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found.")
    if appointment.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only issue prescriptions for your own appointments.")
    if appointment.status not in (AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Prescriptions can only be created for confirmed or completed consultations.",
        )

    med_record = db.query(MedicalRecord).filter(MedicalRecord.appointment_id == appointment.id).first()
    prescription = Prescription(
        prescription_code=generate_entity_code("RX"),
        patient_id=appointment.patient_id,
        doctor_id=doctor.id,
        appointment_id=appointment.id,
        medical_record_id=med_record.id if med_record else None,
        consultation_date=appointment.appointment_date,
        additional_notes=payload.additional_notes.strip() if payload.additional_notes else None,
    )
    db.add(prescription)
    db.flush()

    for item in payload.items:
        db.add(
            PrescriptionItem(
                prescription_id=prescription.id,
                medicine_name=item.medicine_name.strip(),
                dosage=item.dosage.strip(),
                frequency=item.frequency.strip(),
                duration=item.duration.strip(),
                instructions=item.instructions.strip() if item.instructions else None,
            )
        )

    create_notification(
        db,
        recipient_user_id=appointment.patient.user_id,
        notification_type="PRESCRIPTION_AVAILABLE",
        title="New Digital Prescription Available",
        message=f"Dr. {doctor.full_name} issued a prescription ({prescription.prescription_code}) for your consultation on {appointment.appointment_date.isoformat()}.",
        related_entity_type="prescription",
        related_entity_id=prescription.id,
    )
    log_audit_event(
        db,
        actor=current_user,
        action="PRESCRIPTION_CREATED",
        entity_type="prescription",
        entity_id=prescription.id,
        details=f"Issued {prescription.prescription_code} with {len(payload.items)} item(s)",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(prescription)
    return serialize_prescription(prescription)


@router.put("/{prescription_id}", response_model=PrescriptionOut)
def update_prescription(
    prescription_id: int,
    payload: PrescriptionUpdate,
    request: Request,
    doctor: Doctor = Depends(get_current_doctor),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prescription = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not prescription:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")
    if prescription.doctor_id != doctor.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the issuing doctor can modify this prescription.")

    if payload.additional_notes is not None:
        prescription.additional_notes = payload.additional_notes.strip() or None
    if payload.items is not None:
        db.query(PrescriptionItem).filter(PrescriptionItem.prescription_id == prescription.id).delete()
        for item in payload.items:
            db.add(
                PrescriptionItem(
                    prescription_id=prescription.id,
                    medicine_name=item.medicine_name.strip(),
                    dosage=item.dosage.strip(),
                    frequency=item.frequency.strip(),
                    duration=item.duration.strip(),
                    instructions=item.instructions.strip() if item.instructions else None,
                )
            )

    log_audit_event(
        db,
        actor=current_user,
        action="PRESCRIPTION_UPDATED",
        entity_type="prescription",
        entity_id=prescription.id,
        details=f"Updated {prescription.prescription_code}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(prescription)
    return serialize_prescription(prescription)


@router.get("", response_model=List[PrescriptionOut])
def list_prescriptions(
    patient_id: Optional[int] = Query(None),
    appointment_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Prescription)

    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found.")
        query = query.filter(Prescription.patient_id == patient.id)
    elif current_user.role == UserRole.DOCTOR:
        doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        if not doctor:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found.")
        if patient_id is not None:
            if not is_doctor_authorized_for_patient(db, doctor.id, patient_id):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this patient.")
            query = query.filter(Prescription.patient_id == patient_id)
        else:
            query = query.filter(Prescription.doctor_id == doctor.id)
    elif patient_id is not None:
        query = query.filter(Prescription.patient_id == patient_id)

    if appointment_id is not None:
        query = query.filter(Prescription.appointment_id == appointment_id)

    rows = query.order_by(Prescription.consultation_date.desc(), Prescription.created_at.desc()).all()
    return [serialize_prescription(p) for p in rows]


def _check_prescription_access(db: Session, prescription: Prescription, current_user: User):
    if current_user.role == UserRole.PATIENT:
        if not current_user.patient_profile or prescription.patient_id != current_user.patient_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    elif current_user.role == UserRole.DOCTOR:
        if not current_user.doctor_profile or (
            prescription.doctor_id != current_user.doctor_profile.id
            and not is_doctor_authorized_for_patient(db, current_user.doctor_profile.id, prescription.patient_id)
        ):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")


@router.get("/{prescription_id}", response_model=PrescriptionOut)
def get_prescription(
    prescription_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prescription = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not prescription:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")
    _check_prescription_access(db, prescription, current_user)
    return serialize_prescription(prescription)


@router.get("/{prescription_id}/pdf")
def download_prescription_pdf(
    prescription_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prescription = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    if not prescription:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")
    _check_prescription_access(db, prescription, current_user)

    pdf_buffer = generate_prescription_pdf(prescription)
    filename = f"{prescription.prescription_code}.pdf"
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
