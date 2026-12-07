from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..database import get_db
from ..security import verify_password, create_access_token, hash_password
from ..deps import require_roles, get_current_user
from .. import models, schemas

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=schemas.Token)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    # Support logging in via username OR doctor_id
    search_term = form.username.strip()
    user = db.query(models.User).filter(
        or_(
            models.User.username == search_term,
            models.User.doctor_id == search_term
        )
    ).first()

    if not user or not verify_password(form.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials. Please verify your Doctor ID/Username and password."
        )

    full_name = user.full_name or user.username
    doc_id = user.doctor_id or ""
    dept = user.department or "Neurology"

    token = create_access_token(
        subject=user.username,
        role=user.role.value,
        full_name=full_name,
        doctor_id=doc_id,
    )
    return schemas.Token(
        access_token=token,
        role=user.role.value,
        username=user.username,
        full_name=full_name,
        doctor_id=doc_id,
        department=dept,
    )


@router.get("/me", response_model=schemas.UserOut)
def me(user: models.User = Depends(get_current_user)):
    return schemas.UserOut(
        id=user.id,
        username=user.username,
        full_name=user.full_name,
        role=user.role.value,
        doctor_id=user.doctor_id or "",
        department=user.department or "Neurology",
    )


@router.get("/doctors", response_model=List[schemas.UserOut])
def list_doctors(db: Session = Depends(get_db)):
    """Public endpoint providing available verified doctor profiles for quick selection."""
    doctors = db.query(models.User).filter(models.User.role == models.Role.doctor).all()
    return [
        schemas.UserOut(
            id=d.id,
            username=d.username,
            full_name=d.full_name or d.username,
            role=d.role.value,
            doctor_id=d.doctor_id or "",
            department=d.department or "Neurology",
        )
        for d in doctors
    ]


@router.post("/register-doctor", response_model=schemas.Token, status_code=201)
def register_doctor(payload: schemas.DoctorRegisterRequest, db: Session = Depends(get_db)):
    """Registers a new doctor profile and immediately returns an authentication token."""
    clean_username = payload.username.strip().lower()
    clean_name = payload.full_name.strip()
    clean_doc_id = payload.doctor_id.strip() if payload.doctor_id else f"DR-{clean_username.upper()}"
    clean_dept = (payload.department or "Neurology").strip()

    if not clean_username or not clean_name or not payload.password:
        raise HTTPException(status_code=400, detail="Doctor name, username, and password are required.")

    if db.query(models.User).filter(models.User.username == clean_username).first():
        raise HTTPException(status_code=400, detail="This username is already registered. Please choose another.")

    if clean_doc_id and db.query(models.User).filter(models.User.doctor_id == clean_doc_id).first():
        raise HTTPException(status_code=400, detail=f"Doctor ID '{clean_doc_id}' is already registered.")

    new_doctor = models.User(
        username=clean_username,
        full_name=clean_name,
        doctor_id=clean_doc_id,
        department=clean_dept or "Neurology",
        hashed_password=hash_password(payload.password),
        role=models.Role.doctor,
    )
    db.add(new_doctor)
    db.commit()
    db.refresh(new_doctor)

    token = create_access_token(
        subject=new_doctor.username,
        role=new_doctor.role.value,
        full_name=new_doctor.full_name,
        doctor_id=new_doctor.doctor_id,
    )

    return schemas.Token(
        access_token=token,
        role=new_doctor.role.value,
        username=new_doctor.username,
        full_name=new_doctor.full_name,
        doctor_id=new_doctor.doctor_id,
        department=new_doctor.department,
    )


@router.post("/users", response_model=schemas.UserOut, status_code=201)
def create_user(payload: schemas.UserCreate,
                db: Session = Depends(get_db),
                _: models.User = Depends(require_roles("admin"))):
    if db.query(models.User).filter(models.User.username == payload.username).first():
        raise HTTPException(status_code=400, detail="Username already exists")
    try:
        role = models.Role(payload.role)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid role")
    user = models.User(
        username=payload.username,
        full_name=payload.full_name,
        doctor_id=payload.doctor_id,
        department=payload.department,
        hashed_password=hash_password(payload.password),
        role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return schemas.UserOut(
        id=user.id,
        username=user.username,
        full_name=user.full_name,
        role=user.role.value,
        doctor_id=user.doctor_id or "",
        department=user.department or "Neurology",
    )
