# Alzheimer's Clinical Decision Support System (CDSS)
## Comprehensive Technical Architecture, Subsystems & System Documentation

---

## 1. Executive Summary & Clinical Purpose

The **Alzheimer's Clinical Decision Support System (CDSS)** is a dual-modality medical AI software platform designed to assist neurologists, geriatricians, and clinical practitioners in the early screening, differential diagnosis, staging, and longitudinal tracking of Alzheimer's Disease and related dementias.

The system combines two distinct diagnostic modalities into a unified multimodal inference engine:
1. **Clinical Neuropsychological & Functional Scoring:** Validated assessment scales including MMSE (Mini-Mental State Examination), MoCA (Montreal Cognitive Assessment), ADL/IADL (Activities of Daily Living), clinical history, and biomarker flags.
2. **Deep Learning Brain MRI Staging & Visual Attention (XAI):** PyTorch Convolutional Neural Networks (CNN / ResNet) trained on Alzheimer's brain MRI datasets, combined with **Grad-CAM (Gradient-weighted Class Activation Mapping)** and **SHAP (SHapley Additive exPlanations)** to illuminate regions of cerebral and hippocampal tissue atrophy.

---

## 2. Master System Architecture Flowchart

```
+-------------------------------------------------------------------------------------------------+
|                                     ALZHEIMER'S CDSS ARCHITECTURE                               |
+-------------------------------------------------------------------------------------------------+
|                                                                                                 |
|   [ Clinician / Doctor ]                                                                        |
|              |                                                                                  |
|              v                                                                                  |
|   +-----------------------------------------------------------------------------------------+   |
|   | FRONTEND (React 18 + Vite + Recharts + Vanilla Modern CSS Design System)                |   |
|   |   - Login & OAuth2 JWT Session Management (frontend/src/auth.jsx)                       |   |
|   |   - Doctor Clinical Dashboard & Metrics Overview (pages/Dashboard.jsx)                  |   |
|   |   - Patient Directory & Demographic Intake (pages/Patients.jsx, PatientRegister.jsx)    |   |
|   |   - Multi-Domain Cognitive Assessment Entry (pages/Assessment.jsx)                      |   |
|   |   - Standalone MRI Upload & Grad-CAM Heatmap Viewer (pages/MRIAnalyzer.jsx)             |   |
|   |   - Multimodal Explainable AI Diagnostics & Heatmap Visualizer (pages/Result.jsx)       |   |
|   |   - Longitudinal Patient Progress Tracker & Recharts Timeline (pages/Records.jsx)       |   |
|   +-----------------------------------------------------------------------------------------+   |
|              |                                                                                  |
|              | REST API Calls (HTTP / JSON / Multipart Form-Data with JWT Bearer Auth)          |
|              v                                                                                  |
|   +-----------------------------------------------------------------------------------------+   |
|   | BACKEND (Python FastAPI Asynchronous REST API Engine @ Port 8000)                       |   |
|   |   - Authentication & Bcrypt Hashing Router (routers/auth.py)                            |   |
|   |   - Patient CRUD & Search Router (routers/patients.py)                                  |   |
|   |   - Unified Assessment & Diagnostic Pipeline (routers/assessments.py)                   |   |
|   |   - Multi-format MRI Processing & Inference (routers/mri.py)                            |   |
|   |   - Clinical Dashboard Statistics & Activity Log (routers/dashboard.py)                 |   |
|   +-----------------------------------------------------------------------------------------+   |
|         |                              |                                       |                |
|         v                              v                                       v                |
|   +-------------------+    +----------------------------------+    +------------------------+   |
|   | DATABASE LAYER    |    | DEEP LEARNING & ML SUBSYSTEM     |    | REPORTING & EXPORT     |   |
|   | (SQLAlchemy ORM)  |    | (PyTorch + Scikit-Learn + SHAP)  |    | (ReportLab PDF Engine) |   |
|   |                   |    |                                  |    |                        |   |
|   | - users           |    | 1. DICOM/PNG Preprocessing       |    | - Hospital Header      |   |
|   | - patients        |    | 2. PyTorch MRI CNN Classifier    |    | - Demographic Table    |   |
|   | - mri_scans       |    | 3. Genuine Grad-CAM Heatmaps     |    | - Score Matrix         |   |
|   | - assessments     |    | 4. Multimodal Fusion (60/40)     |    | - Embedded Brain CAM   |   |
|   |                   |    | 5. SHAP Tabular Feature Attrib   |    | - Care Plan Actions    |   |
|   | (SQLite / Postgres|    | 6. Diagnostic Reasoning Engine   |    | - Clinician Sign-off   |   |
|   |  dual-compatible) |    +----------------------------------+    +------------------------+   |
|   +-------------------+                                                                         |
+-------------------------------------------------------------------------------------------------+
```

---

## 3. Technology Stack Breakdown

### Frontend Technologies
| Component | Technology | Rationale & Clinical Capability |
| :--- | :--- | :--- |
| **Core Framework** | **React 18** | Component-driven UI architecture, high performance virtual DOM, responsive state hooks. |
| **Build Tool** | **Vite 5** | Ultra-fast Hot Module Replacement (HMR), tree-shaking, optimized production bundle (2.8s build). |
| **Routing** | **React Router v6** | Client-side routing with protected route boundaries (`RequireAuth`) enforcing doctor sign-in. |
| **Styling & Aesthetics** | **Vanilla CSS Design System** | Custom modern medical UI using glassmorphism, HSL tailored palettes, slate dark-mode tokens, smooth hover micro-animations, accessible contrast ratios. Zero heavy CSS framework bloat. |
| **Data Visualization** | **Recharts** | Interactive SVG-rendered charts: Horizontal SHAP feature contribution bar charts, categorical stage probability distributions, and multi-visit longitudinal progress trendlines. |
| **Image Visualizers** | **Canvas & CSS Overlays** | Side-by-side grayscale MRI scan comparison with high-resolution Grad-CAM thermal overlays and dynamic opacity sliders (0% to 100%). |
| **API Client** | **Native Fetch API** | Lightweight asynchronous HTTP client wrapper (`api.js`) with automatic JWT authorization header injection and query-string token fallback. |

### Backend Technologies
| Component | Technology | Rationale & Clinical Capability |
| :--- | :--- | :--- |
| **API Framework** | **FastAPI (Python 3.10+)** | High performance, asynchronous ASGI framework based on Starlette and Pydantic. Built-in interactive Swagger documentation (`/docs`). |
| **ASGI Web Server** | **Uvicorn** | Fast lightning ASGI web server supporting async event loops and auto-reloading. |
| **Data Validation** | **Pydantic v2** | Strict type hinting, serialization, and input validation for all medical scores, demographics, and review requests. |
| **ORM & Database** | **SQLAlchemy 2.0** | Robust Object-Relational Mapping with connection pooling, foreign keys, cascading deletions, and transactional integrity. |
| **Database Engines** | **SQLite / PostgreSQL** | SQLite for lightweight zero-setup local execution (`cdss.db`), PostgreSQL dual-compatibility for production deployments. |
| **Security & Auth** | **OAuth2, JWT (`python-jose`), Bcrypt** | Industry-standard password hashing (salt + bcrypt) and JSON Web Tokens (HS256) with role-based authorization guards (`doctor`, `admin`, `staff`). |
| **Document Generation** | **ReportLab 4.2** | Automated PDF generation engine compiling patient profiles, score matrices, embedded Grad-CAM visuals, and diagnostic sign-offs into print-ready clinical documents. |

### Deep Learning, Machine Learning & Explainable AI (XAI)
| Subsystem | Library / Engine | Technical Implementation |
| :--- | :--- | :--- |
| **Deep Learning Framework** | **PyTorch 2.14+ (CPU/CUDA)** | Deep convolutional neural network for 4-class brain MRI staging (*Non Demented, Very Mild Demented, Mild Demented, Moderate Demented*). |
| **Computer Vision** | **Torchvision, OpenCV, PIL** | Image preprocessing pipeline: DICOM pixel extraction (`pydicom`), intensity normalization, 224x224 spatial resizing, and channel replication. |
| **Visual Attention (XAI)** | **Grad-CAM (PyTorch Hooks)** | Calculates gradients of the target class score with respect to convolutional feature maps (`layer4`), generating spatial attention heatmaps of structural brain atrophy. |
| **Tabular ML Staging** | **Scikit-Learn** | Calibrated classifier trained on demographic, genetic, cognitive, and functional indicators with probability calibration. |
| **Feature Attribution (XAI)** | **SHAP (SHapley Additive exPlanations)** | Game-theoretic feature attribution calculating exact mathematical contributions of MMSE, MoCA, ADL, Age, and Atrophy to the final diagnosis. |

---

## 4. Database Schema & Data Models

The relational database layer (`backend/app/models.py`) consists of 4 core tables:

### 1. `users` Table
Stores authenticated clinical personnel.
- `id` (INTEGER, Primary Key)
- `username` (VARCHAR(64), Unique, Indexed)
- `full_name` (VARCHAR(128), Doctor's complete clinical name)
- `doctor_id` (VARCHAR(64), Unique Doctor Clinical ID, e.g., `DR-NEURO-101`)
- `department` (VARCHAR(128), Medical specialty/department)
- `hashed_password` (VARCHAR(256), Bcrypt hashed)
- `role` (ENUM: `admin`, `doctor`, `staff`)
- `created_at` (TIMESTAMP WITH TIME ZONE)

### 2. `patients` Table
Stores patient demographic profiles and clinical histories.
- `id` (INTEGER, Primary Key, Indexed)
- `full_name` (VARCHAR(128), Not Null)
- `age` (INTEGER, Not Null)
- `gender` (VARCHAR(16), Male/Female/Other)
- `education_years` (INTEGER)
- `medical_history` (TEXT, e.g., Hypertension, Diabetes, Stroke)
- `family_history` (TEXT, e.g., Family history of dementia/Alzheimer's)
- `medications` (TEXT, current medications)
- `created_at` (TIMESTAMP WITH TIME ZONE)
- *Relationships:* `assessments` (one-to-many, cascade delete), `mri_scans` (one-to-many, cascade delete)

### 3. `mri_scans` Table
Stores uploaded brain MRI scan records and deep learning staging outputs.
- `id` (INTEGER, Primary Key, Indexed)
- `patient_id` (INTEGER, Foreign Key -> `patients.id`)
- `filename` (VARCHAR(256))
- `file_path` (VARCHAR(512), Local filesystem path)
- `file_format` (VARCHAR(32), DICOM, PNG, JPG)
- `predicted_stage` (VARCHAR(64), Staging classification)
- `confidence_score` (FLOAT, 0.0 to 100.0)
- `stage_probabilities` (JSON, probability per class)
- `heatmap_path` (VARCHAR(512), Absolute path to Grad-CAM heatmap)
- `heatmap_url` (VARCHAR(512), Relative static URL for web rendering)
- `original_url` (VARCHAR(512), Relative static URL for original image)
- `uploaded_at` (TIMESTAMP WITH TIME ZONE)

### 4. `assessments` Table
Stores comprehensive clinical cognitive evaluations, multimodal predictions, and doctor reviews.
- `id` (INTEGER, Primary Key, Indexed)
- `patient_id` (INTEGER, Foreign Key -> `patients.id`)
- `mri_scan_id` (INTEGER, Foreign Key -> `mri_scans.id`, Nullable)
- `created_by` (VARCHAR(64), Doctor username)
- `created_at` (TIMESTAMP WITH TIME ZONE)
- **Input Scores:**
  - `mmse_score` (FLOAT, 0-30 scale)
  - `moca_score` (FLOAT, 0-30 scale)
  - `adl_score` (FLOAT, 0-100 scale, functional dependence)
  - `behaviour_score` (FLOAT, 0-100 scale)
  - `language_score` (FLOAT, 0-100 scale)
  - `attention_score` (FLOAT, 0-100 scale)
  - `executive_score` (FLOAT, 0-100 scale)
  - `mri_atrophy` (FLOAT, 0.0-1.0 proxy)
  - `voice_biomarker` (FLOAT, 0.0-1.0 proxy)
- **AI Outputs & Explainability:**
  - `predicted_stage` (VARCHAR(32), Canonical stage: `normal`, `mci`, `mild`, `moderate`, `severe`)
  - `stage_probabilities` (JSON, multimodal fused probabilities across all stages)
  - `feature_importance` (JSON, relative weights)
  - `explainable_ai` (JSON, SHAP feature attributions, percentage contributions, and clinical narrative)
  - `recommendations` (JSON, list of evidence-based clinical action items)
  - `mri_heatmap_url` (VARCHAR(512), Link to visual heatmap)
- **Clinician Sign-off & Audit:**
  - `doctor_notes` (TEXT, Physician observations and manual corrections)
  - `review_status` (VARCHAR(32), `pending`, `reviewed`, `confirmed`)
  - `reviewed_by` (VARCHAR(64), Signing physician username)
  - `reviewed_at` (TIMESTAMP WITH TIME ZONE)

---

## 5. Backend Subsystem Architecture (`backend/app/`)

### 1. `main.py`
- Serves as the FastAPI application entrypoint.
- Configures application lifespan (executing database table creation, schema migrations, and user seeding).
- Mounts `/static` for serving MRI scan slices and Grad-CAM heatmaps.
- Configures CORS middleware for frontend communication.
- Implements `/health` (system diagnostics) and `/` (interactive root welcome route).
- Registers routers: `auth`, `patients`, `assessments`, `mri`, and `dashboard`.

### 2. `database.py` & `deps.py`
- Sets up SQLAlchemy engine (`sqlite:///./cdss.db` with SQLite foreign key enforcement).
- Implements `migrate_schema()` to automatically add missing columns across schema updates without data loss.
- `deps.py` provides `get_current_user` and `get_current_user_flexible` to allow authenticating via both the `Authorization: Bearer <token>` header and `?token=` query parameters for browser-initiated PDF report downloads.

### 3. `scoring.py`
- Enforces medical bounds across clinical cognitive tests:
  - **MMSE Bands:** Normal (27-30), Mild Concern (24-26), Mild Dementia (18-23), Moderate (10-17), Severe (0-9).
  - **MoCA Bands:** Normal (26-30), MCI (18-25), Moderate (10-17), Severe (<10).
  - **ADL Dependence:** Independent (0-20), Partial Dependence (21-50), Dependent (>50).
- Calculates a composite clinical risk score ($0.0$ to $1.0$).

### 4. `recommendations.py`
- Expert clinical recommendation engine mapping dementia staging, cognitive deficits, and risk factors into actionable clinical pathways:
  - **Stage Pathways:** Annual tracking for Normal; 6-month repeat neuropsychology for MCI; specialist memory clinic referral and acetylcholinesterase inhibitors (Donepezil 5-10mg) for Mild; NMDA receptor antagonists (Memantine 10-20mg) and wander safety for Moderate; comprehensive memory palliative care for Severe.
  - **Feature-Specific Directives:** MoCA executive deficit protocol (financial oversight); ADL dependence alerts (caregiver respite); volumetric MRI re-evaluation for high hippocampal atrophy; vascular risk reduction (SPRINT-MIND protocol for hypertension/diabetes).

### 5. `reports.py`
- Uses ReportLab to generate multi-page, publication-grade medical clinical PDF reports.
- Integrates patient demographics, raw assessment scores, predicted stage distribution, embedded 224x224 Grad-CAM brain heatmap image, SHAP feature attribution tables, clinical narrative reasoning, physician review sign-off stamps, and legal limitation notices.

### 6. Deep Learning & Explainable AI (`backend/app/ml/`)
- **`mri_classifier.py`**: Loads pre-trained PyTorch convolutional neural network weights. Preprocesses input images, normalizes pixel intensities, and outputs 4-class softmax probabilities (*Non Demented, Very Mild, Mild, Moderate*).
- **`mri_heatmap.py`**: Computes genuine Grad-CAM visual heatmaps. Registers backward hooks on the final convolutional layer, computes gradients against the target class, averages spatial gradients, and overlays a jet/plasma color heatmap onto the grayscale brain scan.
- **`features.py`**: Implements `build_multimodal_feature_vector()` to combine 14 tabular clinical indicators with MRI atrophy embeddings. Contains authoritative clinical cross-walk mapping (`MRI_TO_CLINICAL_MAP`) translating 4-class MRI stages to 5-class clinical diagnoses.
- **`explainability.py`**: Implements `explain_assessment()` to calculate SHAP feature attributions, quantifying exactly how each feature (e.g., MMSE +34%, MRI Atrophy +28%, Age +8%) drove the model's staging.

---

## 6. Frontend Subsystem Architecture (`frontend/src/`)

### 1. `auth.jsx` & `api.js`
- `auth.jsx`: Provides React Context managing logged-in doctor state, token persistence in `localStorage`, and logout cleanup.
- `api.js`: Centralized API service with dedicated async methods:
  - `login(username, password)`
  - `fetchDashboardStats()`
  - `fetchPatients()`, `apiPost('/api/patients', data)`
  - `uploadMRI(patientId, file)`, `analyzeSampleMRI(patientId, sampleKey)`
  - `apiPost('/api/assessments/submit', data)`
  - `reviewAssessment(assessmentId, notes, status)`
  - `reportUrl(assessmentId)`: Appends JWT auth token to URL to enable direct browser downloads.

### 2. Page Components (`frontend/src/pages/`)
- **`Login.jsx`**: Glassmorphism login portal with validation, error banners, and loading indicators.
- **`Dashboard.jsx`**: Main clinical cockpit displaying active doctor greeting, summary metrics (Total Patients, High Risk Alerts, MCI Cases, Pending Doctor Reviews), Quick Action buttons, and a live Recent Patients table.
- **`Patients.jsx`**: Comprehensive patient directory with live search filtering by name, age, or patient ID, stage badges, and direct links to start assessments or view history.
- **`PatientRegister.jsx`**: Clean intake form capturing demographic data, education history, and medical risk checkboxes (Hypertension, Diabetes, Family History of Dementia).
- **`Assessment.jsx`**: Unified assessment entry screen. Allows inputting MMSE (0-30), MoCA (0-30), ADL (0-100), behavioral, language, and executive scores, alongside an optional MRI Scan attachment selector or file uploader.
- **`MRIAnalyzer.jsx`**: Standalone neuroimaging laboratory screen. Supports uploading DICOM/PNG/JPG brain scans or selecting validated clinical demo slices. Triggers PyTorch inference, computes Grad-CAM, and displays side-by-side original scans and attention heatmaps.
- **`Result.jsx`**: Master Explainable AI diagnostic report. Displays:
  - Patient demographic header.
  - Diagnostic KPI cards (Algorithmic Staging, MMSE Score Tier, MoCA Screening Score, Model Confidence).
  - Clinical Decision Support diagnostic narrative.
  - Side-by-side MRI Brain Scan vs. Grad-CAM visual heatmap with interactive opacity slider.
  - Horizontal SHAP feature contribution bar chart (Recharts).
  - Categorical staging probability distribution.
  - Actionable clinical care plan recommendations.
  - Doctor Review & Sign-Off interactive panel (allows recording physician notes and changing status to `Reviewed` or `Confirmed`).
  - One-click **Download Official PDF** report button.
- **`Records.jsx`**: Longitudinal patient history portal. Features an interactive Recharts multi-line trend graph tracking MMSE, MoCA, and ADL trajectory across sequential clinical visits, followed by an audit table of all historical assessments.

---

## 7. How the Website Works End-to-End (Doctor Workflow)

```
[1. Login] ───────────> [2. Dashboard] ───────────> [3. Patient Directory]
Doctor logs in with      Views clinical stats,       Selects existing patient
JWT credentials          high-risk alerts & queue    or registers a new profile
                                                                │
                                                                v
[6. Longitudinal Audit] <── [5. Doctor Review] <── [4. Unified Assessment]
Tracks MMSE/MoCA trends      Records physician notes,  Enters MMSE/ADL scores +
over sequential visits &     confirms staging, and     attaches brain MRI scan;
downloads official PDFs      exports clinical PDF      AI computes Grad-CAM & SHAP
```

1. **Sign In:** The doctor logs into `http://localhost:5173` using their clinical credentials (e.g., `doctor` / `doctor123`).
2. **Dashboard Review:** The doctor reviews dashboard alerts: total registered patients, patients flagged as high-risk, pending reviews, and recent activity.
3. **Select or Register Patient:** The doctor selects an existing patient from the directory or creates a new patient record with medical history.
4. **Conduct Assessment & MRI Analysis:**
   - The doctor inputs cognitive scores (MMSE, MoCA, ADL).
   - The doctor attaches an MRI brain scan (or selects an available clinical scan).
   - Upon clicking **Submit Diagnostic Assessment**, the backend executes the multimodal pipeline: deep learning feature extraction + tabular scoring + SHAP attribution + Grad-CAM generation.
5. **Analyze Explainable AI Results:**
   - The doctor reviews the predicted stage and confidence.
   - Inspects the Grad-CAM visual attention overlay highlighting brain atrophy in the hippocampus or ventricles.
   - Evaluates the SHAP bar chart showing which specific risk factors drove the staging.
   - Reviews the automated clinical care plan (medications, safety, follow-up schedule).
6. **Doctor Sign-Off & Official PDF Export:**
   - The doctor enters their clinical observations into the **Doctor Review** panel and marks the assessment as **Confirmed**.
   - Clicks **Download Official PDF** to generate and download a print-ready clinical report.
7. **Longitudinal Progress Tracking:**
   - Over subsequent visits, the doctor opens the patient's **Longitudinal Record** to view multi-visit progression charts showing whether cognitive scores are stable or deteriorating.

---

## 8. Current System Operational Status & Access Points

Both servers are configured and actively running:

| Service | Environment / Framework | URL | Status |
| :--- | :--- | :--- | :--- |
| **Frontend Web App** | React 18, Vite 5 | **[http://localhost:5173](http://localhost:5173)** | **ONLINE (Port 5173)** |
| **Backend REST API** | FastAPI, Uvicorn | **[http://localhost:8000](http://localhost:8000)** | **ONLINE (Port 8000)** |
| **API Documentation** | Swagger UI | **[http://localhost:8000/docs](http://localhost:8000/docs)** | **ONLINE** |
| **System Health Check** | JSON Diagnostics | **[http://localhost:8000/health](http://localhost:8000/health)** | **HEALTHY / READY** |

### Verified Doctor Profiles & Credentials

The system comes pre-seeded with verified physician accounts. Doctors can sign in using either their **Login Username** or **Doctor ID**:

| Doctor Full Name | Doctor ID | Login Username | Department / Specialty | Password |
| :--- | :--- | :--- | :--- | :--- |
| **Dr. Isha Karnawat, MD** | `DR-NEURO-101` | `dr.karnawat` | Behavioral Neurology | `doctor123` |
| **Dr. Sarah Smith, MD, PhD** | `DR-NEURO-102` | `dr.smith` | Cognitive Neurology | `doctor123` |
| **Dr. Rajesh Patel, MBBS, MD** | `DR-GERI-201` | `dr.patel` | Geriatric Psychiatry | `doctor123` |
| **Dr. David Chen, MD** | `DR-RAD-301` | `dr.chen` | Neuroradiology | `doctor123` |
| **Dr. Robert Miller, MD** | `DR-GERI-501` | `dr.miller` | Geriatric Medicine | `doctor123` |
| **Dr. Alex Mercer, MD** | `DR-100` | `doctor` | General Neurology | `doctor123` |
| **Hospital Administrator** | `ADM-001` | `admin` | Administration | `admin123` |

*New doctors can also register their own name, custom Doctor ID, and department directly from the login screen via the **Register New Doctor** tab.*

---

## 9. Legal & Clinical Research Notice

The Alzheimer's Clinical Decision Support System (CDSS) is developed as an advanced medical AI research prototype. It does not dispense medication, provide definitive autonomous medical diagnoses, or replace the professional judgment of licensed physicians. All machine learning probabilities, SHAP feature attributions, and Grad-CAM visual attention overlays must be independently interpreted and confirmed by a qualified healthcare professional.
