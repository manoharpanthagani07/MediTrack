"""
Seed script for MediTrack development environment.
Creates the initial Administrator account (not exposed via public registration)
plus fictional Departments, Doctors, Schedules, Patients, Appointments,
Medical Records, Prescriptions, and Notifications.
"""

import os
from datetime import date, time, timedelta
from decimal import Decimal
from app.database import SessionLocal
from app.models import (
    Appointment,
    AppointmentStatus,
    AuditLog,
    Department,
    Doctor,
    DoctorSchedule,
    Gender,
    MedicalRecord,
    Notification,
    Patient,
    Prescription,
    PrescriptionItem,
    User,
    UserRole,
)
from app.utils.security import hash_password
from init_db import init_tables


def seed_database():
    init_tables()
    db = SessionLocal()
    try:
        if db.query(User).filter(User.role == UserRole.ADMIN).first():
            print("Seed data already exists (Admin account present). Skipping duplicate seed.")
            return

        admin_email = os.getenv("SEED_ADMIN_EMAIL", "admin@meditrack.demo")
        admin_password = os.getenv("SEED_ADMIN_PASSWORD", "Admin@MediTrack2026")
        demo_password = os.getenv("SEED_DEMO_PASSWORD", "Demo@MediTrack2026")

        # 1. Admin User
        admin_user = User(
            email=admin_email,
            password_hash=hash_password(admin_password),
            role=UserRole.ADMIN,
            is_active=True,
        )
        db.add(admin_user)
        db.flush()

        # 2. Departments
        departments_data = [
            ("Cardiology", "CARD", "Comprehensive heart, vascular, and preventive cardiovascular care."),
            ("Neurology", "NEUR", "Diagnosis and care for brain, spine, and nervous system conditions."),
            ("Orthopedics", "ORTH", "Musculoskeletal, joint, sports medicine, and rehabilitation services."),
            ("Pediatrics", "PEDI", "Primary and preventive healthcare for infants, children, and adolescents."),
            ("Dermatology", "DERM", "Clinical dermatology, skin screenings, and therapeutic skin care."),
            ("General Medicine", "GENM", "Internal medicine, routine checkups, and chronic care coordination."),
        ]
        departments = {}
        for name, code, desc in departments_data:
            dept = Department(name=name, code=code, description=desc, is_active=True)
            db.add(dept)
            db.flush()
            departments[code] = dept

        # 3. Fictional Doctors + Schedules
        doctors_data = [
            {
                "email": "elena.vance@meditrack.demo",
                "code": "DOC-1001",
                "dept": "CARD",
                "name": "Dr. Elena Vance",
                "qual": "MD, FACC",
                "spec": "Interventional Cardiology",
                "exp": 14,
                "fee": Decimal("150.00"),
                "phone": "+1-555-0101",
                "bio": "Board-certified cardiologist specializing in preventive cardiology and hypertension management.",
                "days": [0, 1, 2, 3, 4],
                "start": time(9, 0),
                "end": time(16, 30),
                "slot": 30,
            },
            {
                "email": "marcus.sterling@meditrack.demo",
                "code": "DOC-1002",
                "dept": "NEUR",
                "name": "Dr. Marcus Sterling",
                "qual": "MD, PhD",
                "spec": "Clinical Neurology",
                "exp": 11,
                "fee": Decimal("165.00"),
                "phone": "+1-555-0102",
                "bio": "Neurologist focused on migraine care, peripheral neuropathy, and cognitive health.",
                "days": [0, 1, 3, 4],
                "start": time(9, 30),
                "end": time(17, 0),
                "slot": 30,
            },
            {
                "email": "priya.nair@meditrack.demo",
                "code": "DOC-1003",
                "dept": "GENM",
                "name": "Dr. Priya Nair",
                "qual": "MBBS, MD (Internal Medicine)",
                "spec": "Internal & Preventive Medicine",
                "exp": 9,
                "fee": Decimal("95.00"),
                "phone": "+1-555-0103",
                "bio": "Primary care physician managing diabetes, thyroid disorders, and annual wellness screenings.",
                "days": [0, 1, 2, 3, 4, 5],
                "start": time(8, 30),
                "end": time(16, 0),
                "slot": 30,
            },
            {
                "email": "david.chen@meditrack.demo",
                "code": "DOC-1004",
                "dept": "ORTH",
                "name": "Dr. David Chen",
                "qual": "MD, FAAOS",
                "spec": "Sports Orthopedics",
                "exp": 12,
                "fee": Decimal("140.00"),
                "phone": "+1-555-0104",
                "bio": "Orthopedic specialist treating joint injuries, osteoarthritis, and physical recovery.",
                "days": [1, 2, 3, 4, 5],
                "start": time(10, 0),
                "end": time(17, 30),
                "slot": 30,
            },
            {
                "email": "sofia.alvarez@meditrack.demo",
                "code": "DOC-1005",
                "dept": "PEDI",
                "name": "Dr. Sofia Alvarez",
                "qual": "MD, FAAP",
                "spec": "Pediatric Care",
                "exp": 8,
                "fee": Decimal("110.00"),
                "phone": "+1-555-0105",
                "bio": "Dedicated pediatrician supporting developmental milestones, immunizations, and family wellness.",
                "days": [0, 1, 2, 4, 5],
                "start": time(9, 0),
                "end": time(16, 0),
                "slot": 30,
            },
            {
                "email": "arjun.mehta@meditrack.demo",
                "code": "DOC-1006",
                "dept": "DERM",
                "name": "Dr. Arjun Mehta",
                "qual": "MD, Dermatology",
                "spec": "Clinical Dermatology",
                "exp": 7,
                "fee": Decimal("120.00"),
                "phone": "+1-555-0106",
                "bio": "Specialist in eczema, acne management, and preventive dermatologic screenings.",
                "days": [0, 2, 3, 4],
                "start": time(10, 0),
                "end": time(17, 0),
                "slot": 30,
            },
        ]

        doctors = {}
        for d in doctors_data:
            u = User(
                email=d["email"],
                password_hash=hash_password(demo_password),
                role=UserRole.DOCTOR,
                is_active=True,
            )
            db.add(u)
            db.flush()
            doc = Doctor(
                user_id=u.id,
                doctor_code=d["code"],
                department_id=departments[d["dept"]].id,
                full_name=d["name"],
                qualification=d["qual"],
                specialization=d["spec"],
                experience_years=d["exp"],
                consultation_fee=d["fee"],
                phone=d["phone"],
                bio=d["bio"],
                is_available=True,
            )
            db.add(doc)
            db.flush()
            for dow in range(7):
                db.add(
                    DoctorSchedule(
                        doctor_id=doc.id,
                        day_of_week=dow,
                        start_time=d["start"],
                        end_time=d["end"],
                        slot_duration_minutes=d["slot"],
                        is_active=(dow in d["days"]),
                    )
                )
            doctors[d["code"]] = doc

        # 4. Fictional Patients
        patients_data = [
            {
                "email": "jordan.taylor@meditrack.demo",
                "code": "PAT-2001",
                "name": "Jordan Taylor",
                "phone": "+1-555-0201",
                "dob": date(1992, 5, 14),
                "gender": Gender.MALE,
                "blood": "O+",
                "addr": "410 Oakridge Lane, Suite 4B",
                "ec_name": "Morgan Taylor",
                "ec_phone": "+1-555-0291",
            },
            {
                "email": "maya.lin@meditrack.demo",
                "code": "PAT-2002",
                "name": "Maya Lin",
                "phone": "+1-555-0202",
                "dob": date(1988, 11, 22),
                "gender": Gender.FEMALE,
                "blood": "A+",
                "addr": "88 Harbor View Ave",
                "ec_name": "Daniel Lin",
                "ec_phone": "+1-555-0292",
            },
            {
                "email": "liam.brooks@meditrack.demo",
                "code": "PAT-2003",
                "name": "Liam Brooks",
                "phone": "+1-555-0203",
                "dob": date(1979, 3, 9),
                "gender": Gender.MALE,
                "blood": "B+",
                "addr": "192 Maple Terrace",
                "ec_name": "Claire Brooks",
                "ec_phone": "+1-555-0293",
            },
            {
                "email": "hannah.patel@meditrack.demo",
                "code": "PAT-2004",
                "name": "Hannah Patel",
                "phone": "+1-555-0204",
                "dob": date(1996, 8, 30),
                "gender": Gender.FEMALE,
                "blood": "AB+",
                "addr": "75 Cedar Crest Court",
                "ec_name": "Rohan Patel",
                "ec_phone": "+1-555-0294",
            },
        ]

        patients = {}
        for p in patients_data:
            u = User(
                email=p["email"],
                password_hash=hash_password(demo_password),
                role=UserRole.PATIENT,
                is_active=True,
            )
            db.add(u)
            db.flush()
            pat = Patient(
                user_id=u.id,
                patient_code=p["code"],
                full_name=p["name"],
                phone=p["phone"],
                date_of_birth=p["dob"],
                gender=p["gender"],
                blood_group=p["blood"],
                address=p["addr"],
                emergency_contact_name=p["ec_name"],
                emergency_contact_phone=p["ec_phone"],
            )
            db.add(pat)
            db.flush()
            patients[p["code"]] = pat

        # 5. Appointments across past, today, and upcoming dates
        today = date.today()

        def next_weekday(start_d: date, weekday_target: int) -> date:
            days = (weekday_target - start_d.weekday()) % 7
            return start_d + timedelta(days=days or 7)

        appts_seed = [
            # Completed past appointments
            ("APT-3001", "PAT-2001", "DOC-1001", today - timedelta(days=12), time(10, 0), time(10, 30), AppointmentStatus.COMPLETED, "Routine blood pressure & ECG evaluation"),
            ("APT-3002", "PAT-2001", "DOC-1003", today - timedelta(days=6), time(9, 0), time(9, 30), AppointmentStatus.COMPLETED, "Annual metabolic wellness checkup"),
            ("APT-3003", "PAT-2002", "DOC-1002", today - timedelta(days=9), time(11, 0), time(11, 30), AppointmentStatus.COMPLETED, "Recurring tension headache follow-up"),
            ("APT-3004", "PAT-2003", "DOC-1004", today - timedelta(days=4), time(14, 0), time(14, 30), AppointmentStatus.COMPLETED, "Right knee stiffness after jogging"),
            ("APT-3005", "PAT-2004", "DOC-1006", today - timedelta(days=2), time(11, 0), time(11, 30), AppointmentStatus.CANCELLED, "Seasonal skin dryness check"),
            # Today / Upcoming appointments
            ("APT-3006", "PAT-2001", "DOC-1001", today, time(15, 0), time(15, 30), AppointmentStatus.CONFIRMED, "Follow-up lipid panel review"),
            ("APT-3007", "PAT-2002", "DOC-1003", today, time(14, 0), time(14, 30), AppointmentStatus.PENDING, "Thyroid lab discussion"),
            ("APT-3008", "PAT-2003", "DOC-1001", next_weekday(today, 1), time(9, 30), time(10, 0), AppointmentStatus.CONFIRMED, "Cardiac preventive screening"),
            ("APT-3009", "PAT-2004", "DOC-1003", next_weekday(today, 2), time(10, 30), time(11, 0), AppointmentStatus.PENDING, "Persistent fatigue consultation"),
            ("APT-3010", "PAT-2001", "DOC-1004", next_weekday(today, 3), time(11, 0), time(11, 30), AppointmentStatus.PENDING, "Mild shoulder strain evaluation"),
        ]

        created_appts = {}
        for code, p_code, d_code, a_date, st, en, status_val, reason in appts_seed:
            doc = doctors[d_code]
            pat = patients[p_code]
            appt = Appointment(
                appointment_code=code,
                patient_id=pat.id,
                doctor_id=doc.id,
                department_id=doc.department_id,
                appointment_date=a_date,
                start_time=st,
                end_time=en,
                status=status_val,
                reason=reason,
            )
            db.add(appt)
            db.flush()
            created_appts[code] = appt

        # 6. Medical Records & Prescriptions for completed appointments
        rec1 = MedicalRecord(
            record_code="REC-4001",
            patient_id=patients["PAT-2001"].id,
            doctor_id=doctors["DOC-1001"].id,
            appointment_id=created_appts["APT-3001"].id,
            consultation_date=created_appts["APT-3001"].appointment_date,
            diagnosis="Mild Stage-1 Essential Hypertension (Controlled)",
            consultation_notes="Patient reports good adherence to low-sodium diet and 30 minutes daily brisk walking. ECG normal sinus rhythm.",
            observations="Heart sounds S1/S2 normal, no murmurs, no peripheral edema.",
            vitals_bp="128/82 mmHg",
            vitals_hr="72 bpm",
            vitals_temp="98.4 F",
        )
        rec2 = MedicalRecord(
            record_code="REC-4002",
            patient_id=patients["PAT-2001"].id,
            doctor_id=doctors["DOC-1003"].id,
            appointment_id=created_appts["APT-3002"].id,
            consultation_date=created_appts["APT-3002"].appointment_date,
            diagnosis="Routine Wellness Exam — Vitamin D Insufficiency",
            consultation_notes="Fasting glucose and renal panel within normal limits. Mildly low 25-OH Vitamin D noted.",
            observations="Alert, well-hydrated, normal respiratory auscultation.",
            vitals_bp="122/78 mmHg",
            vitals_hr="70 bpm",
            vitals_temp="98.6 F",
        )
        rec3 = MedicalRecord(
            record_code="REC-4003",
            patient_id=patients["PAT-2002"].id,
            doctor_id=doctors["DOC-1002"].id,
            appointment_id=created_appts["APT-3003"].id,
            consultation_date=created_appts["APT-3003"].appointment_date,
            diagnosis="Episodic Tension-Type Headache",
            consultation_notes="No red-flag neurological deficits. Triggered by extended screen time and irregular hydration.",
            observations="Cranial nerves II-XII intact, normal gait and reflexes.",
            vitals_bp="116/74 mmHg",
            vitals_hr="76 bpm",
            vitals_temp="98.5 F",
        )
        db.add_all([rec1, rec2, rec3])
        db.flush()

        rx1 = Prescription(
            prescription_code="RX-5001",
            patient_id=patients["PAT-2001"].id,
            doctor_id=doctors["DOC-1001"].id,
            appointment_id=created_appts["APT-3001"].id,
            medical_record_id=rec1.id,
            consultation_date=created_appts["APT-3001"].appointment_date,
            additional_notes="Continue home blood pressure log twice weekly and bring log to follow-up.",
        )
        rx2 = Prescription(
            prescription_code="RX-5002",
            patient_id=patients["PAT-2001"].id,
            doctor_id=doctors["DOC-1003"].id,
            appointment_id=created_appts["APT-3002"].id,
            medical_record_id=rec2.id,
            consultation_date=created_appts["APT-3002"].appointment_date,
            additional_notes="Take Vitamin D3 after breakfast for better absorption.",
        )
        rx3 = Prescription(
            prescription_code="RX-5003",
            patient_id=patients["PAT-2002"].id,
            doctor_id=doctors["DOC-1002"].id,
            appointment_id=created_appts["APT-3003"].id,
            medical_record_id=rec3.id,
            consultation_date=created_appts["APT-3003"].appointment_date,
            additional_notes="Practice 20-20-20 screen breaks and maintain 2.5L daily hydration.",
        )
        db.add_all([rx1, rx2, rx3])
        db.flush()

        db.add_all(
            [
                PrescriptionItem(
                    prescription_id=rx1.id,
                    medicine_name="Amlodipine",
                    dosage="5 mg",
                    frequency="Once daily (Morning)",
                    duration="30 days",
                    instructions="Take at the same time each morning with water.",
                ),
                PrescriptionItem(
                    prescription_id=rx1.id,
                    medicine_name="Omega-3 Fish Oil",
                    dosage="1000 mg",
                    frequency="Once daily",
                    duration="30 days",
                    instructions="Take after dinner.",
                ),
                PrescriptionItem(
                    prescription_id=rx2.id,
                    medicine_name="Cholecalciferol (Vitamin D3)",
                    dosage="2000 IU",
                    frequency="Once daily",
                    duration="60 days",
                    instructions="Take with a meal containing healthy fats.",
                ),
                PrescriptionItem(
                    prescription_id=rx3.id,
                    medicine_name="Magnesium Glycinate",
                    dosage="200 mg",
                    frequency="Once daily (Bedtime)",
                    duration="30 days",
                    instructions="Take with water before sleep.",
                ),
            ]
        )

        # 7. Notifications & Audit Logs
        db.add_all(
            [
                Notification(
                    recipient_user_id=patients["PAT-2001"].user_id,
                    notification_type="APPOINTMENT_CONFIRMED",
                    title="Appointment Confirmed",
                    message=f"Your appointment APT-3006 with Dr. Elena Vance on {today.isoformat()} at 15:00 is confirmed.",
                    related_entity_type="appointment",
                    related_entity_id=created_appts["APT-3006"].id,
                    is_read=False,
                ),
                Notification(
                    recipient_user_id=patients["PAT-2001"].user_id,
                    notification_type="PRESCRIPTION_AVAILABLE",
                    title="Prescription Available",
                    message="Dr. Elena Vance issued digital prescription RX-5001. You may download the PDF anytime.",
                    related_entity_type="prescription",
                    related_entity_id=rx1.id,
                    is_read=False,
                ),
                Notification(
                    recipient_user_id=doctors["DOC-1001"].user_id,
                    notification_type="APPOINTMENT_BOOKED",
                    title="Upcoming Today's Consultation",
                    message=f"Jordan Taylor is scheduled today at 15:00 (APT-3006).",
                    related_entity_type="appointment",
                    related_entity_id=created_appts["APT-3006"].id,
                    is_read=False,
                ),
                AuditLog(
                    actor_user_id=admin_user.id,
                    actor_email=admin_user.email,
                    actor_role=UserRole.ADMIN.value,
                    action="SYSTEM_SEEDED",
                    entity_type="system",
                    details="Initialized MediTrack demo hospital data with fictional accounts.",
                    ip_address="127.0.0.1",
                ),
            ]
        )

        db.commit()
        print("MediTrack demo database seeded successfully.")
        print(f"  Admin:   {admin_email} / {admin_password}")
        print(f"  Doctor:  elena.vance@meditrack.demo / {demo_password}")
        print(f"  Patient: jordan.taylor@meditrack.demo / {demo_password}")
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
