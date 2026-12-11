from datetime import datetime
from typing import Any, List, Optional
from pydantic import BaseModel, Field


class NotificationOut(BaseModel):
    id: int
    recipient_user_id: int
    notification_type: str
    title: str
    message: str
    is_read: bool
    related_entity_type: Optional[str] = None
    related_entity_id: Optional[int] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminNotificationCreate(BaseModel):
    recipient_role: str = Field(..., description="ALL, PATIENT, DOCTOR, or USER")
    recipient_user_id: Optional[int] = None
    title: str = Field(..., min_length=2, max_length=200)
    message: str = Field(..., min_length=2, max_length=2000)
    notification_type: str = Field("SYSTEM_ANNOUNCEMENT", max_length=60)


class AuditLogOut(BaseModel):
    id: int
    actor_user_id: Optional[int] = None
    actor_email: Optional[str] = None
    actor_role: Optional[str] = None
    action: str
    entity_type: str
    entity_id: Optional[int] = None
    details: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class PaginatedResponse(BaseModel):
    items: List[Any]
    total: int
    page: int
    page_size: int
    total_pages: int


class UserActivationUpdate(BaseModel):
    is_active: bool
