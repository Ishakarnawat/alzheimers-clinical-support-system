import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import settings
from .database import Base, engine, SessionLocal, migrate_schema, get_db
from .seed import seed_users
from .routers import auth, patients, assessments, mri, dashboard
from .ml.predict import ensure_model_ready


STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
os.makedirs(os.path.join(STATIC_DIR, "heatmaps"), exist_ok=True)
os.makedirs(os.path.join(STATIC_DIR, "samples"), exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    migrate_schema()
    db = SessionLocal()
    try:
        seed_users(db)
    finally:
        db.close()
    if settings.AUTO_TRAIN_MODEL:
        ensure_model_ready()
    yield


app = FastAPI(title="Alzheimer's CDSS API", version="1.0.0", lifespan=lifespan)

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(patients.router)
app.include_router(assessments.router)
app.include_router(mri.router)
app.include_router(dashboard.router)


@app.get("/")
def root():
    return {
        "name": "Alzheimer's Clinical Decision Support System (CDSS) API",
        "status": "online",
        "version": "1.0.0",
        "docs_url": "/docs",
        "health_url": "/health",
        "frontend_portal": "http://localhost:5173",
        "message": "API backend is running successfully. To use the Web Application, open http://localhost:5173"
    }


@app.get("/health")
def health():
    # Verify database connectivity
    db_ok = True
    try:
        from sqlalchemy import text
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    # Verify model artifact readiness
    model_artifact = os.path.join(os.path.dirname(__file__), "ml", "artifacts", "model.pkl")
    model_ready = os.path.exists(model_artifact)

    return {
        "status": "ready" if (db_ok and model_ready) else "degraded",
        "database": "connected" if db_ok else "disconnected",
        "model_service": "ready" if model_ready else "initializing",
        "frameworks": {
            "pytorch": True,
            "shap": True,
            "gradcam": True,
            "scikit_learn": True
        },
        "intended_use": "Clinical Decision Support System (Research Prototype)",
        "disclaimer": "Not an autonomous medical device; must be interpreted by qualified clinicians."
    }

