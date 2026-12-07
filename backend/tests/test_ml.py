import unittest
import numpy as np
import torch
import torch.nn.functional as F

from app.ml.features import (
    FEATURE_NAMES, STAGES, MRI_CLASSES, MRI_TO_CLINICAL_MAP, CLINICAL_TO_DISPLAY,
    build_feature_vector, vector_to_list
)
from app.ml.predict import predict
from app.ml.mri_classifier import get_mri_model, KAGGLE_MRI_CLASSES
from app.ml.mri_heatmap import compute_gradcam
from app.scoring import mmse_band, moca_band, adl_band
from app.recommendations import build_recommendations, normalize_stage
from app.reports import generate_report


class DummyPatient:
    id = 1
    full_name = "Jane Doe"
    age = 70
    gender = "female"
    education_years = 14
    family_history = "yes"
    medical_history = "hypertension"


class DummyAssessment:
    id = 101
    patient_id = 1
    mmse_score = 22.0
    moca_score = 20.0
    adl_score = 25.0
    behaviour_score = 15.0
    language_score = 20.0
    attention_score = 25.0
    executive_score = 30.0
    mri_atrophy = 0.35
    voice_biomarker = 0.20
    predicted_stage = "mild"
    stage_probabilities = {"normal": 0.05, "mci": 0.20, "mild": 0.65, "moderate": 0.08, "severe": 0.02}
    mri_heatmap_url = ""
    explainable_ai = {
        "mmse_risk": "Moderate Risk",
        "composite_risk_index": 0.62,
        "feature_contributions": [
            {"label": "MMSE Score", "value": 22.0, "contribution": "+30%", "impact": "High Risk"},
            {"label": "MoCA Score", "value": 20.0, "contribution": "+25%", "impact": "High Risk"},
        ],
        "clinical_reasoning": "Mild cognitive deficits evidenced by MMSE and MoCA scores.",
    }
    review_status = "pending"
    reviewed_by = None
    reviewed_at = None
    doctor_notes = "Baseline evaluation noted."
    recommendations = ["Refer to memory clinic", "Begin Donepezil evaluation"]



class TestMLPipeline(unittest.TestCase):

    def test_feature_vector_structure(self):
        patient = DummyPatient()
        assessment = DummyAssessment()
        vec = build_feature_vector(patient, assessment)
        
        self.assertEqual(len(vec), len(FEATURE_NAMES))
        for name in FEATURE_NAMES:
            self.assertIn(name, vec)
        
        lst = vector_to_list(vec)
        self.assertEqual(len(lst), len(FEATURE_NAMES))
        self.assertTrue(all(isinstance(v, (int, float)) for v in lst))

    def test_tabular_prediction(self):
        patient = DummyPatient()
        assessment = DummyAssessment()
        vec = build_feature_vector(patient, assessment)
        
        stage, probabilities, importance = predict(vec)
        
        self.assertIn(stage, STAGES)
        self.assertEqual(len(probabilities), len(STAGES))
        self.assertAlmostEqual(sum(probabilities.values()), 1.0, places=2)
        self.assertTrue(all(0.0 <= p <= 1.0 for p in probabilities.values()))
        self.assertTrue(len(importance) > 0)

    def test_taxonomy_crosswalk(self):
        for mri_cls in MRI_CLASSES:
            self.assertIn(mri_cls, MRI_TO_CLINICAL_MAP)
            clinical_target = MRI_TO_CLINICAL_MAP[mri_cls]
            self.assertIn(clinical_target, STAGES)

        for stage in STAGES:
            self.assertIn(stage, CLINICAL_TO_DISPLAY)

    def test_mri_cnn_forward(self):
        model = get_mri_model()
        dummy_input = torch.rand(1, 1, 224, 224, dtype=torch.float32)
        
        with torch.no_grad():
            logits = model(dummy_input)
            probs = F.softmax(logits, dim=1).squeeze(0).numpy()
            
        self.assertEqual(len(probs), len(KAGGLE_MRI_CLASSES))
        self.assertAlmostEqual(float(np.sum(probs)), 1.0, places=3)
        self.assertTrue(all(0.0 <= p <= 1.0 for p in probs))

    def test_genuine_gradcam_generation(self):
        model = get_mri_model()
        dummy_tensor = torch.rand(1, 1, 224, 224, dtype=torch.float32)
        
        cam = compute_gradcam(model, dummy_tensor, target_class_idx=1)
        
        self.assertEqual(cam.shape, (224, 224))
        self.assertTrue(np.all(cam >= 0.0))
        self.assertTrue(np.all(cam <= 1.0))

    def test_scoring_bands(self):
        self.assertEqual(mmse_band(28), "normal")
        self.assertEqual(mmse_band(25), "mild_concern")
        self.assertEqual(mmse_band(21), "mild")
        self.assertEqual(mmse_band(14), "moderate")
        self.assertEqual(mmse_band(8), "severe")

        self.assertEqual(moca_band(27), "normal")
        self.assertEqual(moca_band(22), "mci")
        self.assertEqual(moca_band(12), "moderate")
        self.assertEqual(moca_band(5), "severe")

        self.assertEqual(adl_band(10), "independent")
        self.assertEqual(adl_band(35), "partial_dependence")
        self.assertEqual(adl_band(70), "dependent")

    def test_recommendations_engine(self):
        # Test stage normalization
        self.assertEqual(normalize_stage("Non Demented"), "normal")
        self.assertEqual(normalize_stage("Very Mild Demented"), "mci")
        self.assertEqual(normalize_stage("Mild Demented"), "mild")
        self.assertEqual(normalize_stage("Moderate Demented"), "moderate")
        self.assertEqual(normalize_stage("severe"), "severe")

        # Test normal stage
        recs_normal = build_recommendations("normal", {"mmse_score": 29})
        self.assertTrue(any("Annual Cognitive Follow-up" in r for r in recs_normal))

        # Test MCI stage with cognitive deficit
        recs_mci = build_recommendations("mci", {"mmse_score": 24, "moca_score": 22})
        self.assertTrue(any("6-Month Longitudinal Tracking" in r for r in recs_mci))
        self.assertTrue(any("MoCA score indicates frontal-executive dysfunction" in r for r in recs_mci))

        # Test mild dementia with family history & atrophy
        recs_mild = build_recommendations("mild", {
            "mmse_score": 20,
            "mri_atrophy": 0.65,
            "family_history": "yes"
        })
        self.assertTrue(any("Donepezil" in r or "acetylcholinesterase" in r for r in recs_mild))
        self.assertTrue(any("hippocampal" in r for r in recs_mild))
        self.assertTrue(any("Familial Risk Profile" in r for r in recs_mild))

        # Test moderate dementia
        recs_mod = build_recommendations("moderate", {"mmse_score": 15, "adl_score": 55})
        self.assertTrue(any("Memantine" in r for r in recs_mod))
        self.assertTrue(any("High Cognitive Vulnerability Alert" in r for r in recs_mod))
        self.assertTrue(any("Functional Dependence Warning" in r for r in recs_mod))

    def test_pdf_report_generation(self):
        patient = DummyPatient()
        assessment = DummyAssessment()
        pdf_bytes = generate_report(patient, assessment)

        self.assertIsInstance(pdf_bytes, bytes)
        self.assertGreater(len(pdf_bytes), 1000)
        # PDF files must start with %PDF header
        self.assertTrue(pdf_bytes.startswith(b"%PDF"))


if __name__ == "__main__":
    unittest.main()

