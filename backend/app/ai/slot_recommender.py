"""
Future Smart Appointment Slot Recommender.
Computes top available appointment slots across a doctor or department based on schedule availability.
"""

from datetime import date, timedelta
from typing import List, Optional
from sqlalchemy.orm import Session
from app.models import Doctor
from app.services.appointment_service import get_doctor_available_slots


def recommend_next_available_slots(
    db: Session,
    *,
    department_id: Optional[int] = None,
    doctor_id: Optional[int] = None,
    days_ahead: int = 7,
    preferred_period: Optional[str] = None,  # "morning" | "afternoon" | None
    limit: int = 6,
) -> List[dict]:
    query = db.query(Doctor).filter(Doctor.is_available == True)
    if doctor_id:
        query = query.filter(Doctor.id == doctor_id)
    elif department_id:
        query = query.filter(Doctor.department_id == department_id)

    doctors = [d for d in query.all() if d.user and d.user.is_active]
    recommendations: List[dict] = []
    today = date.today()

    for offset in range(days_ahead):
        target = today + timedelta(days=offset)
        for doc in doctors:
            avail = get_doctor_available_slots(db, doc.id, target)
            for slot in avail.get("slots", []):
                if not slot["is_available"]:
                    continue
                hour = int(slot["start_time"].split(":")[0])
                if preferred_period == "morning" and hour >= 12:
                    continue
                if preferred_period == "afternoon" and hour < 12:
                    continue
                recommendations.append(
                    {
                        "doctor_id": doc.id,
                        "doctor_name": doc.full_name,
                        "department_name": doc.department.name if doc.department else "",
                        "specialization": doc.specialization,
                        "date": target.isoformat(),
                        "start_time": slot["start_time"],
                        "end_time": slot["end_time"],
                    }
                )
                if len(recommendations) >= limit:
                    return recommendations
    return recommendations
