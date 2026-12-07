import os
import io
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
import numpy as np
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user, get_current_user_flexible
from .. import models, schemas
from ..scoring import compute_scores
from ..ml.features import build_multimodal_feature_vector
from ..ml.predict import predict
from ..ml.explainability import explain_assessment
from ..ml.mri_heatmap import generate_mri_heatmap
from ..recommendations import build_recommendations
from ..reports import generate_report

router = APIRouter(prefix="/api", tags=["assessments"])


def _run_pipeline(patient, assessment, db: Session):
    """Scoring -> multimodal feature engineering -> ML + PyTorch MRI DL fusion -> Explainable AI (SHAP) -> recommendations."""
    mri_scan = None
    if assessment.mri_scan_id:
        mri_scan = db.get(models.MRIScan, assessment.mri_scan_id)
        if mri_scan:
            assessment.mri_heatmap_url = mri_scan.heatmap_url
            if assessment.mri_atrophy == 0:
                stage_atrophy = {
                    "Non Demented": 0.15,
                    "Very Mild Demented": 0.38,
                    "Mild Demented": 0.62,
                    "Moderate Demented": 0.85
                }
                assessment.mri_atrophy = stage_atrophy.get(mri_scan.predicted_stage, 0.3)

    compute_scores(assessment)  # validates/interprets clinical score bands
    features = build_multimodal_feature_vector(patient, assessment, mri_scan)
    stage, probabilities, importance = predict(features)

    # Multimodal Fusion with PyTorch MRI Deep Learning model output if real MRI scan attached
    if mri_scan and mri_scan.stage_probabilities:
        mri_probs = mri_scan.stage_probabilities
        # Map 4-class MRI probabilities to 5-class clinical staging
        from ..ml.features import MRI_TO_CLINICAL_MAP
        mapped_mri = {s: 0.0 for s in probabilities.keys()}
        for mri_cls, prob in mri_probs.items():
            clinical_key = MRI_TO_CLINICAL_MAP.get(mri_cls, "normal")
            mapped_mri[clinical_key] = mapped_mri.get(clinical_key, 0.0) + float(prob)

        # 60% Tabular Clinical Assessment + 40% Deep Learning Image Probability
        fused_probs = {}
        for s in probabilities.keys():
            fused_probs[s] = 0.60 * probabilities.get(s, 0.0) + 0.40 * mapped_mri.get(s, 0.0)

        tot = sum(fused_probs.values()) or 1.0
        fused_probs = {k: round(v / tot, 4) for k, v in fused_probs.items()}
        top_stage = max(fused_probs.items(), key=lambda kv: kv[1])[0]
        stage = top_stage
        probabilities = fused_probs
        importance["mri_brain_scan_atrophy"] = 0.25
        tot_imp = sum(importance.values()) or 1.0
        importance = {k: round(v / tot_imp, 4) for k, v in sorted(importance.items(), key=lambda kv: kv[1], reverse=True)}

    # If no MRI scan was attached, keep mri_heatmap_url empty. Do not synthesize fake images.
    if not mri_scan:
        assessment.mri_heatmap_url = ""

    # Phase 4 Explainable AI (SHAP feature attribution & diagnostic reasoning)
    xai = explain_assessment(
        patient=patient,
        assessment=assessment,
        features=features,
        stage=stage,
        probabilities=probabilities,
        raw_importance=importance,
        mri_scan=mri_scan
    )

    assessment.predicted_stage = stage
    assessment.stage_probabilities = probabilities
    assessment.feature_importance = importance
    assessment.explainable_ai = xai
    assessment.recommendations = build_recommendations(stage, features)


@router.post("/patients/{patient_id}/assessments", response_model=schemas.AssessmentOut, status_code=201)
def create_assessment(patient_id: int,
                      payload: schemas.AssessmentCreate,
                      db: Session = Depends(get_db),
                      user: models.User = Depends(get_current_user)):
    patient = db.get(models.Patient, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    doctor_signature = f"{user.full_name} ({user.doctor_id})" if user.doctor_id else (user.full_name or user.username)
    assessment = models.Assessment(patient_id=patient_id, created_by=doctor_signature,
                                   **payload.model_dump())
    _run_pipeline(patient, assessment, db)
    db.add(assessment)
    db.commit()
    db.refresh(assessment)
    return assessment


@router.post("/assessments/submit", response_model=schemas.AssessmentSubmitResponse, status_code=201)
def submit_assessment_unified(payload: schemas.AssessmentSubmitRequest,
                             db: Session = Depends(get_db),
                             user: models.User = Depends(get_current_user)):
    patient = db.get(models.Patient, payload.patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    data = payload.model_dump()
    pid = data.pop("patient_id")
    doctor_signature = f"{user.full_name} ({user.doctor_id})" if user.doctor_id else (user.full_name or user.username)
    assessment = models.Assessment(patient_id=pid, created_by=doctor_signature, **data)
    _run_pipeline(patient, assessment, db)
    db.add(assessment)
    db.commit()
    db.refresh(assessment)

    xai = assessment.explainable_ai or {}
    return {
        "assessment_id": assessment.id,
        "patient_id": patient.id,
        "clinical_score": {
            "mmse_risk": xai.get("mmse_risk", "Moderate Risk"),
            "composite_index": xai.get("composite_risk_index", 0.5),
        },
        "mri_prediction": {
            "stage": assessment.predicted_stage,
            "confidence": xai.get("model_confidence", round(float(assessment.stage_probabilities.get(assessment.predicted_stage, 0.5) * 100.0), 1)),
        },
        "explainable_ai": xai,
    }


@router.get("/patients/{patient_id}/assessments", response_model=List[schemas.AssessmentOut])
def list_assessments(patient_id: int,
                     db: Session = Depends(get_db),
                     _: models.User = Depends(get_current_user)):
    return (db.query(models.Assessment)
            .filter(models.Assessment.patient_id == patient_id)
            .order_by(models.Assessment.created_at.asc()).all())


@router.get("/assessments/{assessment_id}", response_model=schemas.AssessmentOut)
def get_assessment(assessment_id: int,
                   db: Session = Depends(get_db),
                   _: models.User = Depends(get_current_user)):
    a = db.get(models.Assessment, assessment_id)
    if not a:
        raise HTTPException(status_code=404, detail="Assessment not found")
    return a


@router.patch("/assessments/{assessment_id}/review", response_model=schemas.AssessmentOut)
def review_assessment(assessment_id: int,
                      payload: schemas.AssessmentReviewRequest,
                      db: Session = Depends(get_db),
                      user: models.User = Depends(get_current_user)):
    a = db.get(models.Assessment, assessment_id)
    if not a:
        raise HTTPException(status_code=404, detail="Assessment not found")
    a.doctor_notes = payload.doctor_notes
    a.review_status = payload.review_status
    doctor_signature = f"{user.full_name} ({user.doctor_id})" if user.doctor_id else (user.full_name or user.username)
    a.reviewed_by = doctor_signature
    a.reviewed_at = models._now()
    db.commit()
    db.refresh(a)
    return a


@router.get("/patients/{patient_id}/history")
def get_patient_history(patient_id: int,
                        db: Session = Depends(get_db),
                        _: models.User = Depends(get_current_user)):
    patient = db.get(models.Patient, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    assessments = (db.query(models.Assessment)
                   .filter(models.Assessment.patient_id == patient_id)
                   .order_by(models.Assessment.created_at.asc()).all())

    visits = []
    for idx, a in enumerate(assessments, start=1):
        visits.append({
            "visit_number": idx,
            "assessment_id": a.id,
            "created_at": a.created_at.isoformat() if a.created_at else None,
            "mmse_score": a.mmse_score,
            "moca_score": a.moca_score,
            "adl_score": a.adl_score,
            "predicted_stage": a.predicted_stage,
            "stage_probabilities": a.stage_probabilities or {},
            "review_status": a.review_status,
            "doctor_notes": a.doctor_notes,
            "report_url": f"/api/assessments/{a.id}/report",
            "mri_heatmap_url": a.mri_heatmap_url,
        })

    return {
        "patient": {
            "id": patient.id,
            "full_name": patient.full_name,
            "age": patient.age,
            "gender": patient.gender,
            "education_years": patient.education_years,
            "medical_history": patient.medical_history,
            "family_history": patient.family_history,
        },
        "total_assessments": len(assessments),
        "visits": visits,
        "score_progression": [
            {
                "visit": f"Visit #{v['visit_number']}",
                "date": v["created_at"][:10] if v["created_at"] else "",
                "mmse": v["mmse_score"],
                "moca": v["moca_score"],
                "adl": v["adl_score"],
                "stage": v["predicted_stage"],
            }
            for v in visits
        ],
    }


@router.get("/assessments/{assessment_id}/report")
@router.get("/reports/pdf/{assessment_id}")
def download_report(assessment_id: int,
                    db: Session = Depends(get_db),
                    _: models.User = Depends(get_current_user_flexible)):
    a = db.get(models.Assessment, assessment_id)
    if not a:
        raise HTTPException(status_code=404, detail="Assessment not found")
    patient = db.get(models.Patient, a.patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    pdf_bytes = generate_report(patient, a)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=report_{assessment_id}.pdf"})

