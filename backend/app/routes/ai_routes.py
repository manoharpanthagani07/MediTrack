from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.ai.health_assistant import answer_healthcare_query
from app.ai.report_summarizer import build_report_summary_preview
from app.ai.slot_recommender import recommend_next_available_slots
from app.config import get_settings
from app.database import get_db
from app.models import MedicalReport, User, UserRole
from app.services.authz_service import is_doctor_authorized_for_patient
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/ai", tags=["AI Integration (Modular)"])


class AssistantQueryRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=1000)


@router.get("/status")
def ai_status():
    settings = get_settings()
    return {
        "ai_enabled": settings.AI_ENABLED,
        "provider": settings.AI_PROVIDER,
        "modules": ["healthcare_information_assistant", "report_summarizer_hook", "slot_recommender"],
    }


@router.post("/assistant")
def healthcare_information_assistant(
    payload: AssistantQueryRequest,
    current_user: User = Depends(get_current_user),
):
    return answer_healthcare_query(payload.question)


@router.get("/recommend-slots")
def recommend_slots(
    department_id: Optional[int] = Query(None),
    doctor_id: Optional[int] = Query(None),
    preferred_period: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    slots = recommend_next_available_slots(
        db,
        department_id=department_id,
        doctor_id=doctor_id,
        preferred_period=preferred_period,
    )
    return {"recommendations": slots}


@router.get("/reports/{report_id}/summary-preview")
def report_summary_preview(
    report_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.query(MedicalReport).filter(MedicalReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medical report not found.")

    if current_user.role == UserRole.PATIENT:
        if not current_user.patient_profile or report.patient_id != current_user.patient_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    elif current_user.role == UserRole.DOCTOR:
        if not current_user.doctor_profile or not is_doctor_authorized_for_patient(
            db, current_user.doctor_profile.id, report.patient_id
        ):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    return build_report_summary_preview(report.extracted_text, report.title)
