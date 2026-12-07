from sqlalchemy.orm import Session
from .config import settings
from .security import hash_password
from . import models

# (username, full_name, password, role, doctor_id, department)
DEFAULT_USERS = [
    ("dr.karnawat", "Dr. Isha Karnawat, MD", "doctor123", models.Role.doctor, "DR-NEURO-101", "Behavioral Neurology"),
    ("dr.smith", "Dr. Sarah Smith, MD, PhD", "doctor123", models.Role.doctor, "DR-NEURO-102", "Cognitive Neurology"),
    ("dr.patel", "Dr. Rajesh Patel, MBBS, MD", "doctor123", models.Role.doctor, "DR-GERI-201", "Geriatric Psychiatry"),
    ("dr.chen", "Dr. David Chen, MD", "doctor123", models.Role.doctor, "DR-RAD-301", "Neuroradiology"),
    ("doctor", "Dr. Alex Mercer, MD", "doctor123", models.Role.doctor, "DR-100", "Neurology"),
    ("admin", "Hospital Chief Administrator", "admin123", models.Role.admin, "ADM-001", "Clinical Administration"),
    ("staff", "Clinical Intake Staff", "staff123", models.Role.staff, "STF-001", "Patient Intake"),
]


def seed_users(db: Session) -> None:
    if not settings.SEED_DEFAULT_USERS:
        return
    for username, full_name, password, role, doc_id, dept in DEFAULT_USERS:
        u = db.query(models.User).filter(models.User.username == username).first()
        if not u:
            db.add(models.User(
                username=username,
                full_name=full_name,
                hashed_password=hash_password(password),
                role=role,
                doctor_id=doc_id,
                department=dept,
            ))
        else:
            # Upgrade existing records with real Doctor Names and Doctor IDs
            if not u.doctor_id:
                u.doctor_id = doc_id
            if u.full_name in ("", "Dr. Default", "Administrator", "Staff Member"):
                u.full_name = full_name
            if not u.department:
                u.department = dept

    # Seed default demonstration patient if DB empty
    patient_exists = db.query(models.Patient).first()
    if not patient_exists:
        p1 = models.Patient(
            full_name="John Doe",
            age=72,
            gender="Male",
            education_years=14,
            medical_history="Hypertension, Mild memory complaints",
            family_history="Maternal grandfather diagnosed with Alzheimer's",
            medications="Lisinopril 10mg"
        )
        p2 = models.Patient(
            full_name="Eleanor Vance",
            age=68,
            gender="Female",
            education_years=16,
            medical_history="Type 2 Diabetes",
            family_history="No family history of dementia",
            medications="Metformin 500mg"
        )
        db.add_all([p1, p2])

    db.commit()
