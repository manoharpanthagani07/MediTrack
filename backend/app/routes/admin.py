from collections import defaultdict
from datetime import date, time, timedelta
from math import ceil
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import (
    Appointment,
    AppointmentStatus,
    AuditLog,
    Department,
    Doctor,
    DoctorSchedule,
    Notification,
    Patient,
    User,
    UserRole,
)
from app.routes.doctors import serialize_doctor
from app.routes.patients import serialize_patient
from app.schemas.system import (
    AdminNotificationCreate,
    AuditLogOut,
    NotificationOut,
    UserActivationUpdate,
)
from app.schemas.users import (
    AdminPatientCreate,
    DoctorCreate,
    DoctorOut,
    DoctorScheduleBulkUpdate,
    DoctorScheduleOut,
    DoctorUpdate,
    PatientOut,
    PatientProfileUpdate,
)
from app.services.audit_service import log_audit_event
from app.services.notification_service import create_notification
from app.utils.code_generator import generate_entity_code
from app.utils.dependencies import get_client_ip, require_roles
from app.utils.security import hash_password

router = APIRouter(prefix="/api/admin", tags=["Administration"])


@router.get("/dashboard")
def get_admin_dashboard(
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    today = date.today()
    total_patients = db.query(Patient).count()
    total_doctors = db.query(Doctor).count()
    total_departments = db.query(Department).count()
    todays_appointments = db.query(Appointment).filter(Appointment.appointment_date == today).count()
    pending_appointments = db.query(Appointment).filter(Appointment.status == AppointmentStatus.PENDING).count()
    completed_appointments = db.query(Appointment).filter(Appointment.status == AppointmentStatus.COMPLETED).count()

    # 1. Appointment Trends (last 14 days)
    start_14 = today - timedelta(days=13)
    recent_appts = (
        db.query(Appointment.appointment_date, Appointment.status)
        .filter(Appointment.appointment_date >= start_14, Appointment.appointment_date <= today + timedelta(days=7))
        .all()
    )
    trend_map = defaultdict(lambda: {"total": 0, "completed": 0, "pending": 0})
    for a_date, a_status in recent_appts:
        key = a_date.isoformat()
        trend_map[key]["total"] += 1
        if a_status == AppointmentStatus.COMPLETED:
            trend_map[key]["completed"] += 1
        elif a_status == AppointmentStatus.PENDING:
            trend_map[key]["pending"] += 1

    appointment_trends = []
    for offset in range(14):
        d = start_14 + timedelta(days=offset)
        key = d.isoformat()
        appointment_trends.append(
            {
                "date": d.strftime("%b %d"),
                "full_date": key,
                "total": trend_map[key]["total"],
                "completed": trend_map[key]["completed"],
                "pending": trend_map[key]["pending"],
            }
        )

    # 2. Department-wise appointments
    dept_rows = (
        db.query(Department.name, func.count(Appointment.id))
        .outerjoin(Appointment, Appointment.department_id == Department.id)
        .group_by(Department.id, Department.name)
        .order_by(func.count(Appointment.id).desc())
        .all()
    )
    department_appointments = [{"department": name, "appointments": count} for name, count in dept_rows]

    # 3. Appointment status distribution
    status_rows = (
        db.query(Appointment.status, func.count(Appointment.id))
        .group_by(Appointment.status)
        .all()
    )
    status_distribution = [{"status": st.value, "count": cnt} for st, cnt in status_rows]

    # 4. Monthly activity (last 6 months)
    all_appts = db.query(Appointment.appointment_date, Appointment.status).all()
    month_map = defaultdict(lambda: {"appointments": 0, "completed": 0})
    for a_date, a_status in all_appts:
        m_key = a_date.strftime("%Y-%m")
        month_map[m_key]["appointments"] += 1
        if a_status == AppointmentStatus.COMPLETED:
            month_map[m_key]["completed"] += 1

    monthly_activity = []
    # Build ordered last 6 calendar months
    y, m = today.year, today.month
    months_ordered = []
    for _ in range(6):
        months_ordered.append((y, m))
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    for yr, mo in reversed(months_ordered):
        key = f"{yr:04d}-{mo:02d}"
        label = date(yr, mo, 1).strftime("%b %Y")
        monthly_activity.append(
            {
                "month": label,
                "appointments": month_map[key]["appointments"],
                "completed": month_map[key]["completed"],
            }
        )

    recent_audit = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(6).all()

    return {
        "stats": {
            "total_patients": total_patients,
            "total_doctors": total_doctors,
            "total_departments": total_departments,
            "todays_appointments": todays_appointments,
            "pending_appointments": pending_appointments,
            "completed_appointments": completed_appointments,
        },
        "charts": {
            "appointment_trends": appointment_trends,
            "department_appointments": department_appointments,
            "status_distribution": status_distribution,
            "monthly_activity": monthly_activity,
        },
        "recent_audit": [AuditLogOut.model_validate(a) for a in recent_audit],
    }


# ---------------- PATIENTS ----------------
@router.get("/patients")
def admin_list_patients(
    search: Optional[str] = Query(None),
    is_active: Optional[bool] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
    sort_by: str = Query("created_at"),
    sort_dir: str = Query("desc"),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    query = db.query(Patient).join(User, User.id == Patient.user_id)
    if is_active is not None:
        query = query.filter(User.is_active == is_active)
    if search:
        like = f"%{search.strip()}%"
        query = query.filter(
            (Patient.full_name.ilike(like))
            | (Patient.patient_code.ilike(like))
            | (User.email.ilike(like))
            | (Patient.phone.ilike(like))
        )

    sort_col = {
        "full_name": Patient.full_name,
        "patient_code": Patient.patient_code,
        "created_at": Patient.created_at,
    }.get(sort_by, Patient.created_at)
    order_expr = sort_col.asc() if sort_dir.lower() == "asc" else sort_col.desc()

    total = query.count()
    items = query.order_by(order_expr).offset((page - 1) * page_size).limit(page_size).all()
    return {
        "items": [serialize_patient(p) for p in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, ceil(total / page_size)),
    }


@router.post("/patients", response_model=PatientOut, status_code=status.HTTP_201_CREATED)
def admin_create_patient(
    payload: AdminPatientCreate,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    email_norm = payload.email.strip().lower()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")

    user = User(email=email_norm, password_hash=hash_password(payload.password), role=UserRole.PATIENT, is_active=True)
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

    log_audit_event(
        db,
        actor=admin,
        action="ADMIN_PATIENT_CREATED",
        entity_type="patient",
        entity_id=patient.id,
        details=f"Admin created patient {patient.patient_code}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(patient)
    return serialize_patient(patient)


@router.put("/patients/{patient_id}", response_model=PatientOut)
def admin_update_patient(
    patient_id: int,
    payload: PatientProfileUpdate,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found.")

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
        actor=admin,
        action="ADMIN_PATIENT_UPDATED",
        entity_type="patient",
        entity_id=patient.id,
        details=f"Admin updated patient {patient.patient_code}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(patient)
    return serialize_patient(patient)


# ---------------- DOCTORS ----------------
@router.get("/doctors")
def admin_list_doctors(
    search: Optional[str] = Query(None),
    department_id: Optional[int] = Query(None),
    is_active: Optional[bool] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
    sort_by: str = Query("created_at"),
    sort_dir: str = Query("desc"),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    query = db.query(Doctor).join(User, User.id == Doctor.user_id)
    if department_id:
        query = query.filter(Doctor.department_id == department_id)
    if is_active is not None:
        query = query.filter(User.is_active == is_active)
    if search:
        like = f"%{search.strip()}%"
        query = query.filter(
            (Doctor.full_name.ilike(like))
            | (Doctor.doctor_code.ilike(like))
            | (Doctor.specialization.ilike(like))
            | (User.email.ilike(like))
        )

    sort_col = {
        "full_name": Doctor.full_name,
        "experience_years": Doctor.experience_years,
        "consultation_fee": Doctor.consultation_fee,
        "created_at": Doctor.created_at,
    }.get(sort_by, Doctor.created_at)
    order_expr = sort_col.asc() if sort_dir.lower() == "asc" else sort_col.desc()

    total = query.count()
    items = query.order_by(order_expr).offset((page - 1) * page_size).limit(page_size).all()
    return {
        "items": [serialize_doctor(d) for d in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, ceil(total / page_size)),
    }


@router.post("/doctors", response_model=DoctorOut, status_code=status.HTTP_201_CREATED)
def admin_create_doctor(
    payload: DoctorCreate,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    email_norm = payload.email.strip().lower()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")
    dept = db.query(Department).filter(Department.id == payload.department_id).first()
    if not dept:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found.")

    user = User(email=email_norm, password_hash=hash_password(payload.password), role=UserRole.DOCTOR, is_active=True)
    db.add(user)
    db.flush()

    doctor = Doctor(
        user_id=user.id,
        doctor_code=generate_entity_code("DOC"),
        department_id=payload.department_id,
        full_name=payload.full_name.strip(),
        qualification=payload.qualification.strip(),
        specialization=payload.specialization.strip(),
        experience_years=payload.experience_years,
        consultation_fee=payload.consultation_fee,
        phone=payload.phone.strip() if payload.phone else None,
        bio=payload.bio.strip() if payload.bio else None,
        is_available=payload.is_available,
    )
    db.add(doctor)
    db.flush()

    # Create default Mon-Fri schedule (09:00-17:00, 30 min slots)
    for dow in range(5):
        db.add(
            DoctorSchedule(
                doctor_id=doctor.id,
                day_of_week=dow,
                start_time=time(9, 0),
                end_time=time(17, 0),
                slot_duration_minutes=30,
                is_active=True,
            )
        )

    log_audit_event(
        db,
        actor=admin,
        action="ADMIN_DOCTOR_CREATED",
        entity_type="doctor",
        entity_id=doctor.id,
        details=f"Admin created doctor {doctor.doctor_code} in {dept.name}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(doctor)
    return serialize_doctor(doctor)


@router.put("/doctors/{doctor_id}", response_model=DoctorOut)
def admin_update_doctor(
    doctor_id: int,
    payload: DoctorUpdate,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found.")

    if payload.department_id is not None:
        dept = db.query(Department).filter(Department.id == payload.department_id).first()
        if not dept:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found.")
        doctor.department_id = payload.department_id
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

    log_audit_event(
        db,
        actor=admin,
        action="ADMIN_DOCTOR_UPDATED",
        entity_type="doctor",
        entity_id=doctor.id,
        details=f"Admin updated doctor {doctor.doctor_code}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(doctor)
    return serialize_doctor(doctor)


@router.put("/doctors/{doctor_id}/schedule")
def admin_update_doctor_schedule(
    doctor_id: int,
    payload: DoctorScheduleBulkUpdate,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found.")

    existing_map = {
        s.day_of_week: s
        for s in db.query(DoctorSchedule).filter(DoctorSchedule.doctor_id == doctor.id).all()
    }
    for item in payload.schedules:
        if item.day_of_week in existing_map:
            s = existing_map[item.day_of_week]
            s.start_time = item.start_time
            s.end_time = item.end_time
            s.slot_duration_minutes = item.slot_duration_minutes
            s.is_active = item.is_active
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
        actor=admin,
        action="ADMIN_DOCTOR_SCHEDULE_UPDATED",
        entity_type="doctor",
        entity_id=doctor.id,
        details=f"Admin updated schedule for {doctor.doctor_code}",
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


@router.get("/schedules")
def admin_list_all_schedules(
    department_id: Optional[int] = Query(None),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    query = db.query(Doctor)
    if department_id:
        query = query.filter(Doctor.department_id == department_id)
    doctors = query.order_by(Doctor.full_name.asc()).all()
    return [serialize_doctor(d) for d in doctors]


# ---------------- USER ACTIVATION ----------------
@router.patch("/users/{user_id}/activation")
def admin_toggle_user_activation(
    user_id: int,
    payload: UserActivationUpdate,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    if user_id == admin.id and not payload.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot deactivate your own admin account.")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User account not found.")

    user.is_active = payload.is_active
    log_audit_event(
        db,
        actor=admin,
        action="USER_ACTIVATION_CHANGED",
        entity_type="user",
        entity_id=user.id,
        details=f"Set is_active={payload.is_active} for {user.email}",
        ip_address=get_client_ip(request),
    )
    db.commit()
    return {"id": user.id, "email": user.email, "is_active": user.is_active}


# ---------------- NOTIFICATIONS ----------------
@router.post("/notifications", status_code=status.HTTP_201_CREATED)
def admin_send_notifications(
    payload: AdminNotificationCreate,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    target_role = payload.recipient_role.upper()
    if target_role == "USER":
        if not payload.recipient_user_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="recipient_user_id is required when target is USER.")
        recipients = db.query(User).filter(User.id == payload.recipient_user_id, User.is_active == True).all()
    elif target_role == "PATIENT":
        recipients = db.query(User).filter(User.role == UserRole.PATIENT, User.is_active == True).all()
    elif target_role == "DOCTOR":
        recipients = db.query(User).filter(User.role == UserRole.DOCTOR, User.is_active == True).all()
    elif target_role == "ALL":
        recipients = db.query(User).filter(User.role != UserRole.ADMIN, User.is_active == True).all()
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="recipient_role must be ALL, PATIENT, DOCTOR, or USER.")

    for u in recipients:
        create_notification(
            db,
            recipient_user_id=u.id,
            notification_type=payload.notification_type,
            title=payload.title.strip(),
            message=payload.message.strip(),
        )

    log_audit_event(
        db,
        actor=admin,
        action="ADMIN_NOTIFICATIONS_SENT",
        entity_type="notification",
        details=f"Sent '{payload.title}' to {len(recipients)} user(s) (target={target_role})",
        ip_address=get_client_ip(request),
    )
    db.commit()
    return {"sent_count": len(recipients)}


@router.get("/notifications")
def admin_list_recent_notifications(
    limit: int = Query(50, ge=1, le=200),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    items = db.query(Notification).order_by(Notification.created_at.desc()).limit(limit).all()
    return [
        {
            "id": n.id,
            "recipient_user_id": n.recipient_user_id,
            "recipient_email": n.recipient.email if n.recipient else None,
            "notification_type": n.notification_type,
            "title": n.title,
            "message": n.message,
            "is_read": n.is_read,
            "created_at": n.created_at,
        }
        for n in items
    ]


# ---------------- AUDIT LOGS ----------------
@router.get("/audit-logs")
def admin_list_audit_logs(
    search: Optional[str] = Query(None),
    action: Optional[str] = Query(None),
    entity_type: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action.ilike(f"%{action.strip()}%"))
    if entity_type:
        query = query.filter(AuditLog.entity_type == entity_type.strip())
    if search:
        like = f"%{search.strip()}%"
        query = query.filter(
            (AuditLog.actor_email.ilike(like))
            | (AuditLog.action.ilike(like))
            | (AuditLog.details.ilike(like))
        )

    total = query.count()
    items = (
        query.order_by(AuditLog.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return {
        "items": [AuditLogOut.model_validate(a) for a in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, ceil(total / page_size)),
    }
