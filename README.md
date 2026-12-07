# AI-Powered Alzheimer's Clinical Decision Support System (CDSS)

A full-stack clinical decision support system that assists clinicians in screening, staging, and longitudinally tracking Alzheimer's disease using multimodal cognitive assessments, deep learning brain MRI analysis, explainable AI (SHAP & Grad-CAM), and automated PDF clinical reporting.

> **DISCLAIMER:** This software is for educational and research purposes only. It is **not** an autonomous medical device and must **not** be used for definitive clinical diagnosis or treatment decisions without qualified clinician interpretation.

---

## System Workflow

![End-to-End Clinical & AI Workflow](docs/images/system_workflow_diagram.png)

```mermaid
flowchart TD
    A["Doctor Portal (/login)<br/>Sign In or Register New Doctor"] --> B["Clinical Dashboard (/)<br/>Metrics, Stage Distribution & Activity"]
    B --> C["Patient Management (/patients)<br/>Register & Select Patient"]
    C --> D["MRI Analyzer (/mri)<br/>Upload Brain MRI (PNG/JPG/DICOM)"]
    C --> E["Clinical Assessment (/patients/:id/assess)<br/>MMSE, MoCA, ADL, Domain Scores & Biomarkers"]
    D --> F["PyTorch CNN Classifier<br/>4-Class MRI Staging + Grad-CAM Heatmap"]
    E --> G["Feature Engineering & ML Model<br/>RandomForest / XGBoost / LightGBM"]
    F --> G
    G --> H["Explainable AI (SHAP)<br/>Top Feature Contributions"]
    H --> I["Stage Prediction & Recommendations<br/>Normal -> MCI -> Mild -> Moderate -> Severe"]
    I --> J["Clinician Review & PDF Report (/assessments/:id)<br/>Notes, Confirmation & ReportLab Export"]
    J --> K["Longitudinal Records (/patients/:id/records)<br/>Progress Tracking & History"]
```

---

## Database Architecture & ER Diagram

The backend uses **SQLAlchemy ORM** (defaulting to local **SQLite** at `backend/cdss.db`, or **PostgreSQL** via `DATABASE_URL`).

![Database Entity-Relationship Diagram](docs/images/database_er_diagram.png)

```mermaid
erDiagram
    USERS {
        int id PK
        string username UK "Unique login username"
        string full_name "Clinician full name"
        string hashed_password "Bcrypt password hash"
        enum role "admin | doctor | staff"
        string doctor_id "Clinician ID (e.g. DR-NEURO-101)"
        string department "Medical specialization"
        datetime created_at
    }

    PATIENTS {
        int id PK
        string full_name
        int age
        string gender
        int education_years
        text medical_history
        text family_history
        text medications
        datetime created_at
    }

    MRI_SCANS {
        int id PK
        int patient_id FK "References patients.id"
        string filename
        string file_format "PNG | JPG | DICOM"
        string predicted_stage "Non/Very Mild/Mild/Moderate Demented"
        float confidence_score
        json stage_probabilities
        string heatmap_path
        string heatmap_url
        string original_url
        datetime uploaded_at
    }

    ASSESSMENTS {
        int id PK
        int patient_id FK "References patients.id"
        int mri_scan_id FK "Nullable, references mri_scans.id"
        string created_by "Clinician username"
        datetime created_at
        float mmse_score
        float moca_score
        float adl_score
        float behaviour_score
        float language_score
        float attention_score
        float executive_score
        float mri_atrophy "0-1 hippocampal atrophy proxy"
        float voice_biomarker "0-1 speech impairment proxy"
        string predicted_stage "Normal | MCI | Mild | Moderate | Severe"
        json stage_probabilities
        json feature_importance
        json explainable_ai "SHAP attribution details"
        json recommendations
        string mri_heatmap_url
        text doctor_notes
        string review_status "pending | reviewed | confirmed"
        string reviewed_by
        datetime reviewed_at
    }

    PATIENTS ||--o{ MRI_SCANS : "has"
    PATIENTS ||--o{ ASSESSMENTS : "undergoes"
    MRI_SCANS ||--o{ ASSESSMENTS : "linked_to"
```

### How Data Flows Across Tables

1. **`users`**: Stores doctors, admins, and staff. New doctors can self-register from the Sign-Up form on `/login` (`POST /api/auth/register-doctor`), which hashes their password and persists their profile (`username`, `full_name`, `doctor_id`, `department`, `role="doctor"`).
2. **`patients`**: Stores patient demographics, education years, medical history, family history, and active medications.
3. **`mri_scans`**: Linked to `patients.id`. Stores uploaded brain MRI scan metadata, the PyTorch CNN predicted stage, class probabilities, and file paths/URLs for both the original slice and the generated **Grad-CAM** attention heatmap.
4. **`assessments`**: Linked to `patients.id` and optionally to `mri_scans.id`. Stores raw neuropsychological/functional scores, engineered biomarker inputs, ML stage predictions, **SHAP** explainability payloads, clinical recommendations, and clinician review status (`pending` -> `reviewed` / `confirmed`).

---

## End-to-End Example Walkthrough

Below is an example of how a clinician uses the system from login to final report:

### Step 1 — Doctor Sign In or Sign Up (`/login`)
- Existing doctors enter their **Username or Doctor ID** and **Password** (e.g., `dr.karnawat` / `doctor123`).
- New doctors click **Sign up** at the bottom of the card, enter their Full Name, Username, optional Doctor ID, Department, and Password, and are immediately stored in `users` and signed in.

### Step 2 — Register or Select a Patient (`/patients`)
Example patient record stored in `patients`:
- **Name:** `John Doe` | **Age:** `72` | **Gender:** `Male` | **Education:** `14 years`
- **Medical History:** `Hypertension, Mild memory complaints`
- **Medications:** `Lisinopril 10mg`

### Step 3 — Brain MRI Analysis & Grad-CAM Heatmap (`/mri`)
The clinician uploads a brain MRI slice (PNG, JPG, or DICOM) or generates a sample MRI. The PyTorch `AlzheimerMRICNN` model classifies the scan and generates a **Grad-CAM** attention overlay highlighting regions influencing the prediction:

| Original Brain MRI Slice | Grad-CAM Attention Heatmap Overlay |
| :---: | :---: |
| ![Original Brain MRI Slice](docs/images/mri_example_original.png) | ![Grad-CAM Attention Heatmap](docs/images/mri_example_gradcam.png) |

### Step 4 — Multimodal Clinical Assessment (`/patients/:id/assess`)
The clinician enters neuropsychological and functional scores (optionally linking the MRI scan):
- **MMSE:** `21 / 30` | **MoCA:** `19 / 30` | **ADL:** `14 / 20`
- **Domain Scores:** Behaviour `6`, Language `7`, Attention `6`, Executive `5`
- **Biomarkers:** MRI Atrophy `0.58`, Voice Biomarker `0.42`

The backend ML pipeline (`RandomForest` / `XGBoost` / `LightGBM`) + **SHAP** computes:
- **Predicted Stage:** `Mild` (with full class probability breakdown across `Normal`, `MCI`, `Mild`, `Moderate`, `Severe`)
- **SHAP Feature Attribution:** Shows which clinical/biomarker features pushed the prediction toward or away from impairment
- **Actionable Recommendations:** e.g., neurologist follow-up, structural MRI review, medication review, and caregiver support guidance

### Step 5 — Clinician Review, PDF Export & Longitudinal Tracking (`/assessments/:id`)
- The doctor adds clinical notes, updates `review_status` (`reviewed` / `confirmed`), and exports a formatted **PDF Clinical Report** (via ReportLab).
- All past assessments and MRI scans remain available under **Patient Records** (`/patients/:id/records`) to track cognitive progression over time.

---

## Key Features

- **Doctor Authentication & Self-Registration (`/login`)**: Clean Sign-In / Sign-Up portal (login via `username` or `doctor_id` + password, JWT bearer auth). New doctors are saved directly in the backend database.
- **Clinical Dashboard (`/`)**: Aggregated patient counts, assessment totals, stage distribution, and recent clinical activity (`/api/dashboard/stats`).
- **Patient Management (`/patients`, `/patients/new`)**: Register patients with demographics, medical/family history, and medications.
- **Deep Learning MRI Analyzer (`/mri`)**: Supports PNG, JPG, and DICOM brain MRI uploads, 4-class PyTorch CNN staging, and Grad-CAM visual heatmaps.
- **Multimodal Clinical Assessment (`/patients/:id/assess`)**: Combines MMSE, MoCA, ADL/IADL, domain scores, MRI atrophy, and voice biomarkers for 5-stage classification.
- **Explainable AI & Clinical Reports (`/assessments/:id`)**: SHAP feature attributions, Grad-CAM MRI overlays, clinical recommendations, clinician review workflow, and ReportLab PDF export.
- **Longitudinal Tracking (`/patients/:id/records`)**: Historical assessments, MRI scans, and cognitive score progression charts.

---

## Tech Stack

- **Backend:** FastAPI, SQLAlchemy, Pydantic, JWT (`python-jose`, `passlib[bcrypt]`), SQLite (local default) / PostgreSQL
- **Machine Learning & XAI:** PyTorch, torchvision, scikit-learn, XGBoost, LightGBM, SHAP, NumPy, pandas, Pillow, matplotlib
- **Reports:** ReportLab (PDF generation)
- **Frontend:** React 18, Vite, React Router, Recharts
- **Infrastructure:** Docker & Docker Compose (optional)

---

## Quick Start (Local Without Docker)

Prerequisites: **Python 3.10+** and **Node.js 18+**. See [RUN_WITHOUT_DOCKER.md](RUN_WITHOUT_DOCKER.md) for full details.

### 1. Start the Backend (Port 8000)

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements-local.txt   # or requirements.txt for full XGBoost/LightGBM
uvicorn app.main:app --reload --port 8000
```

On first startup, the backend automatically creates `backend/cdss.db`, seeds default users and sample patients, and ensures the ML model artifacts are ready.

### 2. Start the Frontend (Port 5173)

```bash
cd frontend
npm install
npm run dev
```

### 3. Access the Application

- **Web Portal:** [http://localhost:5173](http://localhost:5173)
- **Backend API Docs (Swagger):** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Health Check:** [http://localhost:8000/health](http://localhost:8000/health)

---

## Quick Start (Docker)

```bash
cp .env.example .env
docker compose up --build
```

- **Frontend:** `http://localhost:5173`
- **Backend API Docs:** `http://localhost:8000/docs`

---

## Default Seeded Accounts

You can register a new doctor account from the **Sign up** link on the login page, or use any of the seeded accounts below:

| Role | Username | Doctor ID | Password |
| :--- | :--- | :--- | :--- |
| **Doctor** | `dr.karnawat` | `DR-NEURO-101` | `doctor123` |
| **Doctor** | `doctor` | `DR-100` | `doctor123` |
| **Admin** | `admin` | `ADM-001` | `admin123` |
| **Staff** | `staff` | `STF-001` | `staff123` |

> Change default passwords immediately in any non-local environment.

---

## Project Layout

```text
Alzheimer Detection app/
  backend/
    app/
      ml/               # Feature engineering, training, PyTorch MRI CNN, Grad-CAM, SHAP
      routers/          # FastAPI routes (auth, patients, assessments, mri, dashboard)
      models.py         # SQLAlchemy ORM schema (users, patients, mri_scans, assessments)
      main.py           # FastAPI entry point, lifespan seeding & static mounts
    tests/              # Backend ML & pipeline tests
  frontend/
    src/
      pages/            # Login, Dashboard, Patients, MRIAnalyzer, Assessment, Result, Records
      api.js            # REST client
      auth.jsx          # JWT auth context
  docs/
    images/             # Workflow diagram, Database ER diagram, and MRI/Grad-CAM examples
    phases/             # Phase-by-phase architecture notes
  SYSTEM_DOCUMENTATION.md
  RUN_WITHOUT_DOCKER.md
  docker-compose.yml
  README.md
```

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

Made by **Isha**

