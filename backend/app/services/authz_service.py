from sqlalchemy.orm import Session
from app.models import Appointment, AppointmentStatus


def is_doctor_authorized_for_patient(db: Session, doctor_id: int, patient_id: int) -> bool:
    """
    A doctor is authorized to view patient details, medical history, and reports
    only if there is an active or completed clinical relationship (PENDING, CONFIRMED, COMPLETED, NO_SHOW).
    Rejected or cancelled-only relationships without prior consultations do not grant ongoing access
    unless another valid appointment exists.
    """
    authorized_statuses = [
        AppointmentStatus.PENDING,
        AppointmentStatus.CONFIRMED,
        AppointmentStatus.COMPLETED,
        AppointmentStatus.NO_SHOW,
    ]
    match = (
        db.query(Appointment.id)
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.patient_id == patient_id,
            Appointment.status.in_(authorized_statuses),
        )
        .first()
    )
    return match is not None
