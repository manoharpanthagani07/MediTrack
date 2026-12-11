from datetime import date, datetime, time
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator
from app.models.enums import Gender


class DepartmentBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    code: str = Field(..., min_length=2, max_length=20)
    description: Optional[str] = None
    is_active: bool = True


class DepartmentCreate(DepartmentBase):
    pass


class DepartmentUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    code: Optional[str] = Field(None, min_length=2, max_length=20)
    description: Optional[str] = None
    is_active: Optional[bool] = None


class DepartmentOut(DepartmentBase):
    id: int
    doctor_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DoctorScheduleItemIn(BaseModel):
    day_of_week: int = Field(..., ge=0, le=6)
    start_time: time
    end_time: time
    slot_duration_minutes: int = Field(30, ge=10, le=120)
    is_active: bool = True

    @field_validator("end_time")
    @classmethod
    def check_end_after_start(cls, v: time, info):
        start = info.data.get("start_time")
        if start and v <= start:
            raise ValueError("end_time must be after start_time")
        return v


class DoctorScheduleBulkUpdate(BaseModel):
    schedules: List[DoctorScheduleItemIn]


class DoctorScheduleOut(BaseModel):
    id: int
    doctor_id: int
    day_of_week: int
    start_time: time
    end_time: time
    slot_duration_minutes: int
    is_active: bool

    model_config = {"from_attributes": True}


class DoctorCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    department_id: int
    full_name: str = Field(..., min_length=2, max_length=150)
    qualification: str = Field(..., min_length=2, max_length=200)
    specialization: str = Field(..., min_length=2, max_length=150)
    experience_years: int = Field(0, ge=0, le=70)
    consultation_fee: Decimal = Field(Decimal("0.00"), ge=0)
    phone: Optional[str] = Field(None, max_length=30)
    bio: Optional[str] = None
    is_available: bool = True


class DoctorUpdate(BaseModel):
    department_id: Optional[int] = None
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    qualification: Optional[str] = Field(None, min_length=2, max_length=200)
    specialization: Optional[str] = Field(None, min_length=2, max_length=150)
    experience_years: Optional[int] = Field(None, ge=0, le=70)
    consultation_fee: Optional[Decimal] = Field(None, ge=0)
    phone: Optional[str] = Field(None, max_length=30)
    bio: Optional[str] = None
    is_available: Optional[bool] = None


class DoctorOut(BaseModel):
    id: int
    user_id: int
    doctor_code: str
    department_id: int
    department_name: Optional[str] = None
    email: Optional[EmailStr] = None
    is_active: Optional[bool] = None
    full_name: str
    qualification: str
    specialization: str
    experience_years: int
    consultation_fee: Decimal
    phone: Optional[str] = None
    bio: Optional[str] = None
    is_available: bool
    schedules: List[DoctorScheduleOut] = []
    created_at: datetime

    model_config = {"from_attributes": True}


class PatientProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    phone: Optional[str] = Field(None, max_length=30)
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    blood_group: Optional[str] = Field(None, max_length=10)
    address: Optional[str] = None
    emergency_contact_name: Optional[str] = Field(None, max_length=150)
    emergency_contact_phone: Optional[str] = Field(None, max_length=30)


class AdminPatientCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=150)
    phone: Optional[str] = Field(None, max_length=30)
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    blood_group: Optional[str] = Field(None, max_length=10)
    address: Optional[str] = None
    emergency_contact_name: Optional[str] = Field(None, max_length=150)
    emergency_contact_phone: Optional[str] = Field(None, max_length=30)


class PatientOut(BaseModel):
    id: int
    user_id: int
    patient_code: str
    email: Optional[EmailStr] = None
    is_active: Optional[bool] = None
    full_name: str
    phone: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    blood_group: Optional[str] = None
    address: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}
