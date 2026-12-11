from datetime import date
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Appointment, Doctor, MedicalReport, Patient, User, UserRole
from app.schemas.clinical import MedicalReportOut
from app.services.audit_service import log_audit_event
from app.services.authz_service import is_doctor_authorized_for_patient
from app.services.notification_service import create_notification
from app.utils.code_generator import generate_entity_code
from app.utils.dependencies import get_client_ip, get_current_patient, get_current_user
from app.utils.file_storage import get_report_file_path, save_medical_report_pdf

router = APIRouter(prefix="/api/reports", tags=["Medical Reports"])


def serialize_report(rep: MedicalReport) -> MedicalReportOut:
    return MedicalReportOut(
        id=rep.id,
        report_code=rep.report_code,
        patient_id=rep.patient_id,
        patient_name=rep.patient.full_name,
        patient_code=rep.patient.patient_code,
        appointment_id=rep.appointment_id,
        title=rep.title,
        category=rep.category,
        original_filename=rep.original_filename,
        mime_type=rep.mime_type,
        file_size_bytes=rep.file_size_bytes,
        has_extracted_text=bool(rep.extracted_text and rep.extracted_text.strip()),
        upload_date=rep.upload_date,
        created_at=rep.created_at,
    )


@router.post("/upload", response_model=MedicalReportOut, status_code=status.HTTP_201_CREATED)
async def upload_medical_report(
    request: Request,
    title: str = Form(..., min_length=2, max_length=200),
    category: str = Form(..., min_length=2, max_length=80),
    appointment_id: Optional[int] = Form(None),
    file: UploadFile = File(...),
    patient: Patient = Depends(get_current_patient),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    linked_appointment = None
    if appointment_id is not None:
        linked_appointment = db.query(Appointment).filter(Appointment.id == appointment_id).first()
        if not linked_appointment or linked_appointment.patient_id != patient.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only attach reports to your own appointments.",
            )

    original_filename, stored_filename, file_size, extracted_text = await save_medical_report_pdf(file)

    report = MedicalReport(
        report_code=generate_entity_code("REP"),
        patient_id=patient.id,
        appointment_id=linked_appointment.id if linked_appointment else None,
        uploaded_by_user_id=current_user.id,
        title=title.strip(),
        category=category.strip(),
        original_filename=original_filename,
        stored_filename=stored_filename,
        mime_type="application/pdf",
        file_size_bytes=file_size,
        extracted_text=extracted_text or None,
        upload_date=date.today(),
    )
    db.add(report)
    db.flush()

    if linked_appointment and linked_appointment.doctor:
        create_notification(
            db,
            recipient_user_id=linked_appointment.doctor.user_id,
            notification_type="REPORT_UPLOADED",
            title="New Patient Medical Report Uploaded",
            message=f"{patient.full_name} uploaded report '{report.title}' ({report.category}) linked to {linked_appointment.appointment_code}.",
            related_entity_type="medical_report",
            related_entity_id=report.id,
        )

    log_audit_event(
        db,
        actor=current_user,
        action="MEDICAL_REPORT_UPLOADED",
        entity_type="medical_report",
        entity_id=report.id,
        details=f"Uploaded {report.report_code} ({original_filename}, {file_size} bytes)",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(report)
    return serialize_report(report)


@router.get("", response_model=List[MedicalReportOut])
def list_medical_reports(
    patient_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(MedicalReport)

    if current_user.role == UserRole.PATIENT:
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found.")
        query = query.filter(MedicalReport.patient_id == patient.id)
    elif current_user.role == UserRole.DOCTOR:
        doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        if not doctor:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor profile not found.")
        if patient_id is not None:
            if not is_doctor_authorized_for_patient(db, doctor.id, patient_id):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this patient.")
            query = query.filter(MedicalReport.patient_id == patient_id)
        else:
            authorized_patient_ids = (
                db.query(Appointment.patient_id)
                .filter(Appointment.doctor_id == doctor.id)
                .distinct()
            )
            query = query.filter(MedicalReport.patient_id.in_(authorized_patient_ids))
    elif patient_id is not None:
        query = query.filter(MedicalReport.patient_id == patient_id)

    reports = query.order_by(MedicalReport.upload_date.desc(), MedicalReport.created_at.desc()).all()
    return [serialize_report(r) for r in reports]


def _authorize_report_access(db: Session, report: MedicalReport, current_user: User):
    if current_user.role == UserRole.PATIENT:
        if not current_user.patient_profile or report.patient_id != current_user.patient_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    elif current_user.role == UserRole.DOCTOR:
        if not current_user.doctor_profile or not is_doctor_authorized_for_patient(
            db, current_user.doctor_profile.id, report.patient_id
        ):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")


@router.get("/{report_id}/download")
def download_medical_report(
    report_id: int,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.query(MedicalReport).filter(MedicalReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medical report not found.")
    _authorize_report_access(db, report, current_user)

    file_path = get_report_file_path(report.stored_filename)
    log_audit_event(
        db,
        actor=current_user,
        action="MEDICAL_REPORT_DOWNLOADED",
        entity_type="medical_report",
        entity_id=report.id,
        details=f"Downloaded {report.report_code}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    return FileResponse(
        path=str(file_path),
        media_type=report.mime_type,
        filename=report.original_filename,
    )


@router.delete("/{report_id}")
def delete_medical_report(
    report_id: int,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.query(MedicalReport).filter(MedicalReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medical report not found.")

    if current_user.role == UserRole.PATIENT:
        if not current_user.patient_profile or report.patient_id != current_user.patient_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    elif current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the patient owner or admin can delete reports.")

    try:
        file_path = get_report_file_path(report.stored_filename)
        file_path.unlink(missing_ok=True)
    except HTTPException:
        pass

    code = report.report_code
    db.delete(report)
    log_audit_event(
        db,
        actor=current_user,
        action="MEDICAL_REPORT_DELETED",
        entity_type="medical_report",
        entity_id=report_id,
        details=f"Deleted {code}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    return {"message": "Medical report deleted successfully."}
