"""Recommendation engine.

Maps predicted dementia stage + clinical cognitive scores + risk factors to evidence-based
care plans, clinical trials, medications, and lifestyle interventions.
Educational and clinical decision support use only - not autonomous medical advice.
"""
from typing import Dict, List, Any


def normalize_stage(stage: str) -> str:
    """Normalizes both 4-class MRI stages and 5-class clinical stages to canonical keys."""
    s = (stage or "").strip().lower()
    if "non" in s or s == "normal":
        return "normal"
    if "very mild" in s or s == "mci":
        return "mci"
    if "mild" in s:
        return "mild"
    if "moderate" in s:
        return "moderate"
    if "severe" in s:
        return "severe"
    return "normal"


def build_recommendations(stage: str, features: Dict[str, Any]) -> List[str]:
    """Generates structured, multi-dimensional clinical care recommendations

    based on stage, MMSE/MoCA/ADL scores, and risk biomarkers.
    """
    recs: List[str] = []
    norm_stage = normalize_stage(stage)

    # 1. Primary Stage-Specific Care Pathway
    if norm_stage == "normal":
        recs.append("Annual Cognitive Follow-up: Schedule routine annual repeat screening (MMSE/MoCA).")
        recs.append("Brain Health & Lifestyle: Encourage Mediterranean-DASH diet, 150 min/week aerobic exercise, and regular social engagement.")
        recs.append("Vascular Risk Management: Maintain strict control of blood pressure (<130/80 mmHg) and glycemic levels.")
    elif norm_stage == "mci":
        recs.append("6-Month Longitudinal Tracking: Schedule repeat neuropsychological testing and cognitive tracking in 6 months.")
        recs.append("Neurology Baseline Consultation: Refer to behavioral neurologist or memory clinic for formal biomarker evaluation.")
        recs.append("Cholinesterase Inhibitor Consideration: Discuss potential clinical trial eligibility and baseline cholinesterase inhibitor criteria.")
        recs.append("Cognitive Reserve Enhancement: Recommend computer-based cognitive stimulation therapy and occupational therapy.")
    elif norm_stage == "mild":
        recs.append("Neurology & Memory Clinic Referral: Immediate specialist referral for diagnostic confirmation and staging.")
        recs.append("Pharmacotherapy Evaluation: Consider initiation of acetylcholinesterase inhibitors (e.g., Donepezil 5-10 mg daily, Rivastigmine, or Galantamine).")
        recs.append("Caregiver Support & Education: Introduce family to local Alzheimer's association resources and caregiver education programs.")
        recs.append("Home & Driving Safety Assessment: Conduct occupational therapy driving evaluation and home fall-risk safety audit.")
    elif norm_stage == "moderate":
        recs.append("Specialist Multidisciplinary Care: Urgent coordination with neurology, psychiatry, and social services.")
        recs.append("Combination Pharmacotherapy: Evaluate adding NMDA receptor antagonist (Memantine 10-20 mg daily) to cholinesterase inhibitor regimen.")
        recs.append("Structured Home & Environmental Safety: Implement 24-hour supervision plan, medication management lockboxes, and wander prevention.")
        recs.append("Legal & Financial Planning: Encourage completion of advance health directives and durable power of attorney.")
    elif norm_stage == "severe":
        recs.append("Comprehensive Palliative & Specialist Care: Transition to comfort-focused, specialized memory care support.")
        recs.append("Continuous Supervision: Evaluate residential memory care facility placement or dedicated full-time nursing support.")
        recs.append("Comorbidity & Symptom Management: Proactive monitoring of dysphagia, weight loss, skin integrity, and behavioral symptoms.")

    # 2. Cognitive Score-Specific Add-ons
    mmse = float(features.get("mmse_score", 30) or 30)
    if mmse < 18:
        recs.append("High Cognitive Vulnerability Alert: MMSE score < 18 indicates significant cognitive impairment requiring immediate supervisory safeguards.")
    elif mmse <= 23:
        recs.append("Mild-to-Moderate Cognitive Deficit: MMSE 18-23 suggests impaired daily planning; recommend structured daily schedules and memory aids.")

    moca = float(features.get("moca_score", 30) or 30)
    if moca < 26:
        recs.append("Executive Deficit Protocol: MoCA score indicates frontal-executive dysfunction; recommend financial oversight assistance.")

    adl = float(features.get("adl_score", 0) or 0)
    if adl >= 50:
        recs.append("Functional Dependence Warning: ADL score indicates substantial functional dependency; caregiver respite services recommended.")
    elif adl >= 25:
        recs.append("IADL Impairment: Mild functional impairment in instrumental tasks (cooking, finances, medications); home assistance advised.")

    # 3. Biomarker & Imaging Add-ons
    atrophy = float(features.get("mri_atrophy", 0) or 0)
    if atrophy >= 0.5:
        recs.append("Structural Biomarker Correlation: Significant hippocampal/cortical atrophy detected on imaging; order repeat volumetric 3T MRI in 12 months.")

    voice = float(features.get("voice_biomarker", 0) or 0)
    if voice >= 0.5:
        recs.append("Speech/Acoustic Marker Detected: Acoustic language markers indicate potential semantic retrieval deficits; speech pathology consult recommended.")

    # 4. Medical & Family History Add-ons
    fam = str(features.get("family_history", "") or "").lower()
    if fam in ("yes", "1", "positive", "true"):
        recs.append("Familial Risk Profile: Positive family history of dementia; consider genetic counseling (ApoE genotyping discussion) and clinical trial registries.")

    med_hist = str(features.get("medical_history", "") or "").lower()
    if "hyper" in med_hist or "bp" in med_hist or "diabet" in med_hist:
        recs.append("Vascular Risk Mitigation: Co-existing cardiometabolic risk factors detected; adhere to strict SPRINT-MIND vascular risk reduction protocol.")

    return recs
