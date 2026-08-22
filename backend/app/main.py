import logging
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database.connection import init_db
from app.api import cameras, monitoring, videos, alerts, analytics, reports, websocket, models

# Configure Logging
logging.basicConfig(
    level=logging.INFO if settings.DEBUG else logging.WARNING,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("CrowdSafe")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing CrowdSafe AI Database and Services...")
    init_db()
    logger.info("Database initialized successfully.")
    yield
    logger.info("Shutting down CrowdSafe AI Services...")


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="AI-Powered Crowd Monitoring, People Counting & Fall Detection System",
    version="1.0.0",
    lifespan=lifespan
)

# CORS Configuration
origins = settings.CORS_ORIGINS if isinstance(settings.CORS_ORIGINS, list) else ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Open during dev for seamless Next.js communication
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Static Directories for snapshots & data
if os.path.exists(settings.DATA_DIR):
    app.mount("/data", StaticFiles(directory=settings.DATA_DIR), name="data")

# Register API Routers
app.include_router(cameras.router, prefix=settings.API_V1_STR)
app.include_router(monitoring.router, prefix=settings.API_V1_STR)
app.include_router(videos.router, prefix=settings.API_V1_STR)
app.include_router(alerts.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)
app.include_router(reports.router, prefix=settings.API_V1_STR)
app.include_router(models.router, prefix=settings.API_V1_STR)
app.include_router(websocket.router)


@app.get("/")
def root():
    return {
        "system": settings.PROJECT_NAME,
        "version": "1.0.0",
        "status": "ONLINE",
        "ai_pipeline": {
            "person_detector": "YOLOv8m (Class 0: Person)",
            "tracker": "ByteTrack (Persistent IDs)",
            "pose_estimator": "YOLOv8m-Pose (17 Body Keypoints)",
            "fall_detector": "Multi-Frame Temporal Heuristic (15-frame confirmation)",
            "custom_model_support": "models/best.pt"
        },
        "docs_url": "/docs",
        "ws_url": "/ws/monitor"
    }


@app.get("/api/health")
def health_check():
    return {"status": "healthy", "database": "connected", "ai_status": "ready"}
