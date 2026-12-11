from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Department, Doctor, User, UserRole
from app.schemas.users import DepartmentCreate, DepartmentOut, DepartmentUpdate
from app.services.audit_service import log_audit_event
from app.utils.dependencies import get_client_ip, require_roles

router = APIRouter(prefix="/api/departments", tags=["Departments"])


def _serialize_department(dept: Department, doctor_count: int) -> DepartmentOut:
    return DepartmentOut(
        id=dept.id,
        name=dept.name,
        code=dept.code,
        description=dept.description,
        is_active=dept.is_active,
        doctor_count=doctor_count,
        created_at=dept.created_at,
        updated_at=dept.updated_at,
    )


@router.get("", response_model=List[DepartmentOut])
def list_departments(
    search: Optional[str] = Query(None),
    active_only: bool = Query(False),
    db: Session = Depends(get_db),
):
    query = db.query(Department)
    if active_only:
        query = query.filter(Department.is_active == True)
    if search:
        like = f"%{search.strip()}%"
        query = query.filter((Department.name.ilike(like)) | (Department.code.ilike(like)))

    departments = query.order_by(Department.name.asc()).all()

    counts = dict(
        db.query(Doctor.department_id, func.count(Doctor.id))
        .join(User, User.id == Doctor.user_id)
        .filter(User.is_active == True)
        .group_by(Doctor.department_id)
        .all()
    )
    return [_serialize_department(d, counts.get(d.id, 0)) for d in departments]


@router.post("", response_model=DepartmentOut, status_code=status.HTTP_201_CREATED)
def create_department(
    payload: DepartmentCreate,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    name = payload.name.strip()
    code = payload.code.strip().upper()
    exists = db.query(Department).filter((Department.name == name) | (Department.code == code)).first()
    if exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A department with this name or code already exists.",
        )

    dept = Department(
        name=name,
        code=code,
        description=payload.description.strip() if payload.description else None,
        is_active=payload.is_active,
    )
    db.add(dept)
    db.flush()

    log_audit_event(
        db,
        actor=admin,
        action="DEPARTMENT_CREATED",
        entity_type="department",
        entity_id=dept.id,
        details=f"Created department {dept.name} ({dept.code})",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(dept)
    return _serialize_department(dept, 0)


@router.put("/{department_id}", response_model=DepartmentOut)
def update_department(
    department_id: int,
    payload: DepartmentUpdate,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    dept = db.query(Department).filter(Department.id == department_id).first()
    if not dept:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found.")

    if payload.name is not None:
        new_name = payload.name.strip()
        dup = db.query(Department).filter(Department.name == new_name, Department.id != dept.id).first()
        if dup:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Department name already in use.")
        dept.name = new_name

    if payload.code is not None:
        new_code = payload.code.strip().upper()
        dup = db.query(Department).filter(Department.code == new_code, Department.id != dept.id).first()
        if dup:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Department code already in use.")
        dept.code = new_code

    if payload.description is not None:
        dept.description = payload.description.strip()
    if payload.is_active is not None:
        dept.is_active = payload.is_active

    log_audit_event(
        db,
        actor=admin,
        action="DEPARTMENT_UPDATED",
        entity_type="department",
        entity_id=dept.id,
        details=f"Updated department {dept.name} ({dept.code})",
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(dept)

    doc_count = db.query(func.count(Doctor.id)).filter(Doctor.department_id == dept.id).scalar() or 0
    return _serialize_department(dept, doc_count)
