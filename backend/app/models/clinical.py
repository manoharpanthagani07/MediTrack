from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    Date,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    String,
    Text,
    Time,
    func,
)
from sqlalchemy.dialects.mysql import LONGTEXT
from sqlalchemy.orm import relationship
from app.database import Base
from app.models.enums import AppointmentStatus


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    appointment_code = Column(String(32), nullable=False, unique=True)
    patient_id = Column(BigInteger, ForeignKey("patients.id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    doctor_id = Column(BigInteger, ForeignKey("doctors.id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    department_id = Column(BigInteger, ForeignKey("departments.id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    appointment_date = Column(Date, nullable=False, index=True)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)
    status = Column(SAEnum(AppointmentStatus, name="appointment_status_enum"), nullable=False, default=AppointmentStatus.PENDING)
    reason = Column(Text, nullable=False)
    reschedule_requested = Column(Boolean, nullable=False, default=False)
    reschedule_note = Column(Text, nullable=True)
    cancellation_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    patient = relationship("Patient", back_populates="appointments")
    doctor = relationship("Doctor", back_populates="appointments")
    department = relationship("Department", back_populates="appointments")
    medical_record = relationship("MedicalRecord", back_populates="appointment", uselist=False)
    prescriptions = relationship("Prescription", back_populates="appointment")
    medical_reports = relationship("MedicalReport", back_populates="appointment")


class MedicalRecord(Base):
    __tablename__ = "medical_records"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    record_code = Column(String(32), nullable=False, unique=True)
    patient_id = Column(BigInteger, ForeignKey("patients.id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    doctor_id = Column(BigInteger, ForeignKey("doctors.id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    appointment_id = Column(BigInteger, ForeignKey("appointments.id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False, unique=True)
    consultation_date = Column(Date, nullable=False)
    diagnosis = Column(String(500), nullable=False)
    consultation_notes = Column(Text, nullable=False)
    observations = Column(Text, nullable=True)
    vitals_bp = Column(String(30), nullable=True)
    vitals_hr = Column(String(30), nullable=True)
    vitals_temp = Column(String(30), nullable=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    patient = relationship("Patient", back_populates="medical_records")
    doctor = relationship("Doctor", back_populates="medical_records")
    appointment = relationship("Appointment", back_populates="medical_record")
    prescriptions = relationship("Prescription", back_populates="medical_record")


class Prescription(Base):
    __tablename__ = "prescriptions"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    prescription_code = Column(String(32), nullable=False, unique=True)
    patient_id = Column(BigInteger, ForeignKey("patients.id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    doctor_id = Column(BigInteger, ForeignKey("doctors.id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    appointment_id = Column(BigInteger, ForeignKey("appointments.id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    medical_record_id = Column(BigInteger, ForeignKey("medical_records.id", ondelete="SET NULL", onupdate="CASCADE"), nullable=True)
    consultation_date = Column(Date, nullable=False)
    additional_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    patient = relationship("Patient", back_populates="prescriptions")
    doctor = relationship("Doctor", back_populates="prescriptions")
    appointment = relationship("Appointment", back_populates="prescriptions")
    medical_record = relationship("MedicalRecord", back_populates="prescriptions")
    items = relationship("PrescriptionItem", back_populates="prescription", cascade="all, delete-orphan")


class PrescriptionItem(Base):
    __tablename__ = "prescription_items"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    prescription_id = Column(BigInteger, ForeignKey("prescriptions.id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    medicine_name = Column(String(200), nullable=False)
    dosage = Column(String(100), nullable=False)
    frequency = Column(String(100), nullable=False)
    duration = Column(String(100), nullable=False)
    instructions = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    prescription = relationship("Prescription", back_populates="items")


class MedicalReport(Base):
    __tablename__ = "medical_reports"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    report_code = Column(String(32), nullable=False, unique=True)
    patient_id = Column(BigInteger, ForeignKey("patients.id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    appointment_id = Column(BigInteger, ForeignKey("appointments.id", ondelete="SET NULL", onupdate="CASCADE"), nullable=True)
    uploaded_by_user_id = Column(BigInteger, ForeignKey("users.id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    title = Column(String(200), nullable=False)
    category = Column(String(80), nullable=False)
    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(255), nullable=False, unique=True)
    mime_type = Column(String(100), nullable=False)
    file_size_bytes = Column(BigInteger, nullable=False)
    extracted_text = Column(Text().with_variant(LONGTEXT, "mysql"), nullable=True)
    upload_date = Column(Date, nullable=False)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())

    patient = relationship("Patient", back_populates="medical_reports")
    appointment = relationship("Appointment", back_populates="medical_reports")
    uploaded_by = relationship("User")
