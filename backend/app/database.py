from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from .config import settings

# SQLite needs a special connect arg for multithreaded FastAPI use.
connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def migrate_schema():
    """Non-destructive migration to add missing columns to SQLite / PostgreSQL tables."""
    from sqlalchemy import text
    with engine.connect() as conn:
        # Check assessments table columns
        try:
            res = conn.execute(text("PRAGMA table_info(assessments)")).fetchall()
            existing_cols = {row[1] for row in res}
            if existing_cols:
                if "doctor_notes" not in existing_cols:
                    conn.execute(text("ALTER TABLE assessments ADD COLUMN doctor_notes TEXT DEFAULT ''"))
                if "review_status" not in existing_cols:
                    conn.execute(text("ALTER TABLE assessments ADD COLUMN review_status VARCHAR(32) DEFAULT 'pending'"))
                if "reviewed_by" not in existing_cols:
                    conn.execute(text("ALTER TABLE assessments ADD COLUMN reviewed_by VARCHAR(64)"))
                if "reviewed_at" not in existing_cols:
                    conn.execute(text("ALTER TABLE assessments ADD COLUMN reviewed_at TIMESTAMP"))
                conn.commit()
        except Exception:
            pass

        # Check users table columns for doctor_id and department
        try:
            res_u = conn.execute(text("PRAGMA table_info(users)")).fetchall()
            existing_u_cols = {row[1] for row in res_u}
            if existing_u_cols:
                if "doctor_id" not in existing_u_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN doctor_id VARCHAR(64) DEFAULT ''"))
                if "department" not in existing_u_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN department VARCHAR(128) DEFAULT 'Neurology'"))
                conn.commit()
        except Exception:
            pass
