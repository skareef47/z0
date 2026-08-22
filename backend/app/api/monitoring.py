from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.schemas.schemas import MonitoringControlRequest

router = APIRouter(prefix="/monitoring", tags=["Monitoring"])

# Global monitoring state tracker
_monitoring_state = {
    "is_active": True,
    "active_camera_id": 1,
    "source_type": "simulation",  # simulation, camera, video, rtsp
    "status": "RUNNING",
    "ai_engine": "YOLOv8 + ByteTrack + Fall Heuristics",
    "fps": 29.8,
    "uptime_seconds": 12840,
}


@router.get("/status")
def get_monitoring_status():
    return _monitoring_state


@router.post("/start")
def start_monitoring(payload: MonitoringControlRequest = None):
    if payload:
        _monitoring_state["active_camera_id"] = payload.camera_id
        _monitoring_state["source_type"] = payload.source_type
    _monitoring_state["is_active"] = True
    _monitoring_state["status"] = "RUNNING"
    return {"message": "Monitoring service started", "state": _monitoring_state}


@router.post("/stop")
def stop_monitoring():
    _monitoring_state["is_active"] = False
    _monitoring_state["status"] = "STOPPED"
    return {"message": "Monitoring service stopped", "state": _monitoring_state}
