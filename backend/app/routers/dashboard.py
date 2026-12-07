"""FastAPI Router for Clinical Dashboard Analytics & Summary Statistics."""
from typing import Dict, Any, List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from .. import models, schemas

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/stats", response_model=schemas.DashboardStatsOut)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    _: models.User = Depends(get_current_user)
):
    total_patients = db.query(models.Patient).count()

    # Query all assessments ordered by date to find latest per patient
    all_assessments = (
        db.query(models.Assessment)
        .order_by(models.Assessment.created_at.desc())
        .all()
    )

    latest_by_patient = {}
    pending_reviews = 0
    for a in all_assessments:
        if a.patient_id not in latest_by_patient:
            latest_by_patient[a.patient_id] = a
        if a.review_status == "pending":
            pending_reviews += 1

    high_risk_count = 0
    mci_count = 0
    normal_count = 0

    for a in latest_by_patient.values():
        stage = (a.predicted_stage or "").lower()
        if "very mild" in stage or stage == "mci":
            mci_count += 1
        elif "mild" in stage or "moderate" in stage or "severe" in stage:
            high_risk_count += 1
        elif "normal" in stage or "non" in stage:
            normal_count += 1

    recent_patients_db = (
        db.query(models.Patient)
        .order_by(models.Patient.created_at.desc())
        .limit(10)
        .all()
    )

    recent_list: List[Dict[str, Any]] = []
    for p in recent_patients_db:
        latest_a = latest_by_patient.get(p.id)
        recent_list.append({
            "id": p.id,
            "full_name": p.full_name,
            "age": p.age,
            "gender": p.gender,
            "latest_assessment_id": latest_a.id if latest_a else None,
            "latest_mmse": latest_a.mmse_score if latest_a else None,
            "latest_stage": latest_a.predicted_stage if latest_a else "Unassessed",
            "review_status": latest_a.review_status if latest_a else "none",
            "created_at": p.created_at.isoformat() if p.created_at else None,
        })

    return {
        "total_patients": total_patients,
        "high_risk_count": high_risk_count,
        "mci_count": mci_count,
        "normal_count": normal_count,
        "pending_reviews": pending_reviews,
        "recent_patients": recent_list,
        "system_status": {
            "model_ready": True,
            "database_connected": True,
            "gradcam_enabled": True,
            "shap_enabled": True,
            "active_framework": "PyTorch + Scikit-Learn",
            "mode": "Research Prototype — Not for Unsupervised Clinical Use"
        }
    }
