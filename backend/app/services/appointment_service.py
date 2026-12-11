from datetime import date, datetime, time, timedelta
from typing import List, Optional, Tuple
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.models import (
    Appointment,
    AppointmentStatus,
    Doctor,
    DoctorSchedule,
    Patient,
    User,
)
from app.services.audit_service import log_audit_event
from app.services.notification_service import create_notification
from app.utils.code_generator import generate_entity_code

ACTIVE_BOOKING_STATUSES = [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED]

ALLOWED_TRANSITIONS = {
    AppointmentStatus.PENDING: {
        AppointmentStatus.CONFIRMED,
        AppointmentStatus.REJECTED,
        AppointmentStatus.CANCELLED,
    },
    AppointmentStatus.CONFIRMED: {
        AppointmentStatus.COMPLETED,
        AppointmentStatus.NO_SHOW,
        AppointmentStatus.CANCELLED,
    },
    AppointmentStatus.COMPLETED: set(),
    AppointmentStatus.CANCELLED: set(),
    AppointmentStatus.NO_SHOW: set(),
    AppointmentStatus.REJECTED: set(),
}


def compute_schedule_slots(
    schedule: DoctorSchedule,
    target_date: date,
    booked_ranges: List[Tuple[time, time]],
    now_dt: Optional[datetime] = None,
) -> List[dict]:
    if not schedule or not schedule.is_active:
        return []

    now = now_dt or datetime.now()
    if target_date < now.date():
        return []

    slots = []
    current_dt = datetime.combine(target_date, schedule.start_time)
    end_dt = datetime.combine(target_date, schedule.end_time)
    step = timedelta(minutes=schedule.slot_duration_minutes)

    while current_dt + step <= end_dt:
        slot_start = current_dt.time()
        slot_end = (current_dt + step).time()
        is_past = target_date == now.date() and slot_start <= now.time()
        is_booked = any(b_start < slot_end and b_end > slot_start for b_start, b_end in booked_ranges)
        slots.append(
            {
                "start_time": slot_start.strftime("%H:%M"),
                "end_time": slot_end.strftime("%H:%M"),
                "is_available": not is_past and not is_booked,
                "reason_unavailable": "Past time" if is_past else ("Already booked" if is_booked else None),
            }
        )
        current_dt += step

    return slots


def get_doctor_available_slots(db: Session, doctor_id: int, target_date: date) -> dict:
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found.")

    if not doctor.is_available or not doctor.user.is_active:
        return {
            "doctor_id": doctor_id,
            "date": target_date.isoformat(),
            "doctor_available": False,
            "slots": [],
        }

    if target_date < date.today():
        return {
            "doctor_id": doctor_id,
            "date": target_date.isoformat(),
            "doctor_available": True,
            "slots": [],
        }

    weekday = target_date.weekday()
    schedule = (
        db.query(DoctorSchedule)
        .filter(
            DoctorSchedule.doctor_id == doctor_id,
            DoctorSchedule.day_of_week == weekday,
            DoctorSchedule.is_active == True,
        )
        .first()
    )
    if not schedule:
        return {
            "doctor_id": doctor_id,
            "date": target_date.isoformat(),
            "doctor_available": True,
            "slots": [],
        }

    existing = (
        db.query(Appointment.start_time, Appointment.end_time)
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.appointment_date == target_date,
            Appointment.status.in_(ACTIVE_BOOKING_STATUSES),
        )
        .all()
    )

    slots = compute_schedule_slots(schedule, target_date, [(r[0], r[1]) for r in existing])
    return {
        "doctor_id": doctor_id,
        "date": target_date.isoformat(),
        "doctor_available": True,
        "slots": slots,
    }


def book_appointment_tx(
    db: Session,
    *,
    patient: Patient,
    doctor_id: int,
    appointment_date: date,
    start_time: time,
    reason: str,
    actor: User,
    ip_address: Optional[str] = None,
) -> Appointment:
    now = datetime.now()
    if appointment_date < now.date() or (appointment_date == now.date() and start_time <= now.time()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Appointments cannot be booked in the past.",
        )

    # Lock doctor row to serialize concurrent bookings for this doctor
    doctor = (
        db.query(Doctor)
        .filter(Doctor.id == doctor_id)
        .with_for_update()
        .first()
    )
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected doctor not found.")
    if not doctor.is_available or not doctor.user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected doctor is currently unavailable for appointments.",
        )

    weekday = appointment_date.weekday()
    schedule = (
        db.query(DoctorSchedule)
        .filter(
            DoctorSchedule.doctor_id == doctor.id,
            DoctorSchedule.day_of_week == weekday,
            DoctorSchedule.is_active == True,
        )
        .first()
    )
    if not schedule:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Doctor does not have an active schedule on the selected day.",
        )

    step = timedelta(minutes=schedule.slot_duration_minutes)
    # Verify start_time matches a valid slot boundary
    valid_slot = False
    cursor = datetime.combine(appointment_date, schedule.start_time)
    sched_end = datetime.combine(appointment_date, schedule.end_time)
    requested_start_dt = datetime.combine(appointment_date, start_time)
    end_time: Optional[time] = None
    while cursor + step <= sched_end:
        if cursor == requested_start_dt:
            valid_slot = True
            end_time = (cursor + step).time()
            break
        cursor += step

    if not valid_slot or end_time is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected time slot is outside the doctor's configured schedule.",
        )

    # Prevent duplicate booking by same patient
    duplicate = (
        db.query(Appointment)
        .filter(
            Appointment.patient_id == patient.id,
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date == appointment_date,
            Appointment.start_time == start_time,
            Appointment.status.in_(ACTIVE_BOOKING_STATUSES),
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You already have an active booking for this doctor at the selected date and time.",
        )

    # Prevent overlapping appointment for the doctor
    overlapping = (
        db.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date == appointment_date,
            Appointment.status.in_(ACTIVE_BOOKING_STATUSES),
            Appointment.start_time < end_time,
            Appointment.end_time > start_time,
        )
        .with_for_update()
        .first()
    )
    if overlapping:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This time slot has just been booked. Please choose another available slot.",
        )

    appointment = Appointment(
        appointment_code=generate_entity_code("APT"),
        patient_id=patient.id,
        doctor_id=doctor.id,
        department_id=doctor.department_id,
        appointment_date=appointment_date,
        start_time=start_time,
        end_time=end_time,
        status=AppointmentStatus.PENDING,
        reason=reason.strip(),
    )
    db.add(appointment)
    db.flush()

    create_notification(
        db,
        recipient_user_id=doctor.user_id,
        notification_type="APPOINTMENT_BOOKED",
        title="New Appointment Request",
        message=f"{patient.full_name} requested an appointment on {appointment_date.isoformat()} at {start_time.strftime('%H:%M')}.",
        related_entity_type="appointment",
        related_entity_id=appointment.id,
    )
    create_notification(
        db,
        recipient_user_id=patient.user_id,
        notification_type="APPOINTMENT_BOOKED",
        title="Appointment Request Submitted",
        message=f"Your appointment with {doctor.full_name} on {appointment_date.isoformat()} at {start_time.strftime('%H:%M')} is pending confirmation.",
        related_entity_type="appointment",
        related_entity_id=appointment.id,
    )
    log_audit_event(
        db,
        actor=actor,
        action="APPOINTMENT_BOOKED",
        entity_type="appointment",
        entity_id=appointment.id,
        details=f"Booked {appointment.appointment_code} with {doctor.doctor_code} on {appointment_date} {start_time}",
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(appointment)
    return appointment


def transition_appointment_status_tx(
    db: Session,
    *,
    appointment_id: int,
    new_status: AppointmentStatus,
    actor: User,
    note: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> Appointment:
    appointment = (
        db.query(Appointment)
        .filter(Appointment.id == appointment_id)
        .with_for_update()
        .first()
    )
    if not appointment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found.")

    if new_status not in ALLOWED_TRANSITIONS.get(appointment.status, set()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot transition appointment from {appointment.status.value} to {new_status.value}.",
        )

    # Check overlap when confirming just in case
    if new_status == AppointmentStatus.CONFIRMED:
        conflict = (
            db.query(Appointment)
            .filter(
                Appointment.id != appointment.id,
                Appointment.doctor_id == appointment.doctor_id,
                Appointment.appointment_date == appointment.appointment_date,
                Appointment.status == AppointmentStatus.CONFIRMED,
                Appointment.start_time < appointment.end_time,
                Appointment.end_time > appointment.start_time,
            )
            .first()
        )
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another confirmed appointment overlaps this time slot.",
            )

    old_status = appointment.status
    appointment.status = new_status
    if new_status in (AppointmentStatus.CANCELLED, AppointmentStatus.REJECTED) and note:
        appointment.cancellation_reason = note.strip()

    # Notify relevant parties
    patient_user_id = appointment.patient.user_id
    doctor_user_id = appointment.doctor.user_id
    appt_when = f"{appointment.appointment_date.isoformat()} at {appointment.start_time.strftime('%H:%M')}"

    if new_status == AppointmentStatus.CONFIRMED:
        create_notification(
            db,
            recipient_user_id=patient_user_id,
            notification_type="APPOINTMENT_CONFIRMED",
            title="Appointment Confirmed",
            message=f"Your appointment with {appointment.doctor.full_name} on {appt_when} has been confirmed.",
            related_entity_type="appointment",
            related_entity_id=appointment.id,
        )
    elif new_status == AppointmentStatus.REJECTED:
        create_notification(
            db,
            recipient_user_id=patient_user_id,
            notification_type="APPOINTMENT_REJECTED",
            title="Appointment Request Declined",
            message=f"Your appointment request with {appointment.doctor.full_name} on {appt_when} was declined."
            + (f" Reason: {note}" if note else ""),
            related_entity_type="appointment",
            related_entity_id=appointment.id,
        )
    elif new_status == AppointmentStatus.CANCELLED:
        target_user_id = doctor_user_id if actor.id == patient_user_id else patient_user_id
        actor_label = appointment.patient.full_name if actor.id == patient_user_id else appointment.doctor.full_name
        create_notification(
            db,
            recipient_user_id=target_user_id,
            notification_type="APPOINTMENT_CANCELLED",
            title="Appointment Cancelled",
            message=f"Appointment on {appt_when} was cancelled by {actor_label}." + (f" Note: {note}" if note else ""),
            related_entity_type="appointment",
            related_entity_id=appointment.id,
        )
    elif new_status == AppointmentStatus.COMPLETED:
        create_notification(
            db,
            recipient_user_id=patient_user_id,
            notification_type="APPOINTMENT_COMPLETED",
            title="Consultation Completed",
            message=f"Your consultation with {appointment.doctor.full_name} on {appt_when} is marked as completed.",
            related_entity_type="appointment",
            related_entity_id=appointment.id,
        )

    log_audit_event(
        db,
        actor=actor,
        action=f"APPOINTMENT_{new_status.value}",
        entity_type="appointment",
        entity_id=appointment.id,
        details=f"Status changed {old_status.value} -> {new_status.value}" + (f" ({note})" if note else ""),
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(appointment)
    return appointment
