from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import settings

# Engine configuration (SQLite or PostgreSQL)
connect_args = {"check_same_thread": False} if "sqlite" in settings.DATABASE_URL else {}

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    echo=False
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    from app.database import models  # noqa
    Base.metadata.create_all(bind=engine)

    # Automatic column migration for SQLite
    if "sqlite" in settings.DATABASE_URL:
        try:
            with engine.connect() as conn:
                res = conn.exec_driver_sql("PRAGMA table_info(videos)")
                existing_cols = {row[1] for row in res.fetchall()}

                new_cols = {
                    "output_video_path": "VARCHAR(255)",
                    "report_json_path": "VARCHAR(255)",
                    "report_md_path": "VARCHAR(255)",
                    "total_frames": "INTEGER DEFAULT 0",
                    "processed_frames": "INTEGER DEFAULT 0",
                    "processing_fps": "FLOAT DEFAULT 0.0",
                    "progress_percentage": "FLOAT DEFAULT 0.0",
                    "peak_people": "INTEGER DEFAULT 0",
                    "average_people": "FLOAT DEFAULT 0.0",
                    "unique_tracks": "INTEGER DEFAULT 0",
                    "fall_candidates": "INTEGER DEFAULT 0",
                    "confirmed_falls": "INTEGER DEFAULT 0",
                    "total_alerts": "INTEGER DEFAULT 0",
                    "peak_density": "VARCHAR(20) DEFAULT 'NORMAL'",
                    "overall_risk": "VARCHAR(20) DEFAULT 'SAFE'",
                    "error_message": "TEXT",
                    "started_at": "DATETIME",
                    "completed_at": "DATETIME"
                }
                for col, col_type in new_cols.items():
                    if col not in existing_cols:
                        try:
                            conn.exec_driver_sql(f"ALTER TABLE videos ADD COLUMN {col} {col_type}")
                        except Exception:
                            pass
                conn.commit()
        except Exception:
            pass
