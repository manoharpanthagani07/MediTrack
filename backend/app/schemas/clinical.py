from datetime import date, datetime, time
from typing import List, Optional
from pydantic import BaseModel, Field
from app.models.enums import AppointmentStatus


class AppointmentCreate(BaseModel):
    doctor_id: int
    appointment_date: date
    start_time: time
    reason: str = Field(..., min_length=3, max_length=1000)


class AppointmentStatusUpdate(BaseModel):
    status: AppointmentStatus
    note: Optional[str] = Field(None, max_length=500)


class AppointmentRescheduleRequest(BaseModel):
    reschedule_note: str = Field(..., min_length=3, max_length=500)


class AppointmentOut(BaseModel):
    id: int
    appointment_code: str
    patient_id: int
    patient_name: str
    patient_code: str
    doctor_id: int
    doctor_name: str
    doctor_code: str
    doctor_specialization: str
    department_id: int
    department_name: str
    appointment_date: date
    start_time: time
    end_time: time
    status: AppointmentStatus
    reason: str
    reschedule_requested: bool
    reschedule_note: Optional[str] = None
    cancellation_reason: Optional[str] = None
    has_medical_record: bool = False
    has_prescription: bool = False
    created_at: datetime
    updated_at: datetime


class MedicalRecordCreate(BaseModel):
    appointment_id: int
    diagnosis: str = Field(..., min_length=2, max_length=500)
    consultation_notes: str = Field(..., min_length=3, max_length=5000)
    observations: Optional[str] = Field(None, max_length=3000)
    vitals_bp: Optional[str] = Field(None, max_length=30)
    vitals_hr: Optional[str] = Field(None, max_length=30)
    vitals_temp: Optional[str] = Field(None, max_length=30)


class MedicalRecordUpdate(BaseModel):
    diagnosis: Optional[str] = Field(None, min_length=2, max_length=500)
    consultation_notes: Optional[str] = Field(None, min_length=3, max_length=5000)
    observations: Optional[str] = Field(None, max_length=3000)
    vitals_bp: Optional[str] = Field(None, max_length=30)
    vitals_hr: Optional[str] = Field(None, max_length=30)
    vitals_temp: Optional[str] = Field(None, max_length=30)


class MedicalRecordOut(BaseModel):
    id: int
    record_code: str
    patient_id: int
    patient_name: str
    patient_code: str
    doctor_id: int
    doctor_name: str
    doctor_specialization: str
    appointment_id: int
    appointment_code: str
    consultation_date: date
    diagnosis: str
    consultation_notes: str
    observations: Optional[str] = None
    vitals_bp: Optional[str] = None
    vitals_hr: Optional[str] = None
    vitals_temp: Optional[str] = None
    prescription_id: Optional[int] = None
    prescription_code: Optional[str] = None
    created_at: datetime


class PrescriptionItemIn(BaseModel):
    medicine_name: str = Field(..., min_length=1, max_length=200)
    dosage: str = Field(..., min_length=1, max_length=100)
    frequency: str = Field(..., min_length=1, max_length=100)
    duration: str = Field(..., min_length=1, max_length=100)
    instructions: Optional[str] = Field(None, max_length=500)


class PrescriptionItemOut(PrescriptionItemIn):
    id: int
    model_config = {"from_attributes": True}


class PrescriptionCreate(BaseModel):
    appointment_id: int
    additional_notes: Optional[str] = Field(None, max_length=2000)
    items: List[PrescriptionItemIn] = Field(..., min_length=1)


class PrescriptionUpdate(BaseModel):
    additional_notes: Optional[str] = Field(None, max_length=2000)
    items: Optional[List[PrescriptionItemIn]] = Field(None, min_length=1)


class PrescriptionOut(BaseModel):
    id: int
    prescription_code: str
    patient_id: int
    patient_name: str
    patient_code: str
    doctor_id: int
    doctor_name: str
    doctor_qualification: str
    department_name: str
    appointment_id: int
    appointment_code: str
    medical_record_id: Optional[int] = None
    consultation_date: date
    additional_notes: Optional[str] = None
    items: List[PrescriptionItemOut] = []
    created_at: datetime


class MedicalReportOut(BaseModel):
    id: int
    report_code: str
    patient_id: int
    patient_name: str
    patient_code: str
    appointment_id: Optional[int] = None
    title: str
    category: str
    original_filename: str
    mime_type: str
    file_size_bytes: int
    has_extracted_text: bool
    upload_date: date
    created_at: datetime
