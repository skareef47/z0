from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field
import datetime


# Camera Schemas
class CameraBase(BaseModel):
    name: str
    url: str
    location: Optional[str] = "Main Concourse"
    fps: Optional[int] = 30
    resolution: Optional[str] = "1920x1080"
    zone_assignment: Optional[str] = "Zone A, Zone B"
    is_active: Optional[bool] = True


class CameraCreate(CameraBase):
    pass


class CameraUpdate(BaseModel):
    name: Optional[str] = None
    url: Optional[str] = None
    location: Optional[str] = None
    status: Optional[str] = None
    fps: Optional[int] = None
    resolution: Optional[str] = None
    zone_assignment: Optional[str] = None
    is_active: Optional[bool] = None


class CameraResponse(CameraBase):
    id: int
    status: str
    created_at: datetime.datetime
    updated_at: Optional[datetime.datetime] = None

    class Config:
        from_attributes = True


# Zone Schemas
class ZoneBase(BaseModel):
    name: str
    camera_id: Optional[int] = None
    coordinates: Optional[List[List[float]]] = None
    max_capacity: int = 30
    warning_threshold: float = 0.60
    danger_threshold: float = 0.85


class ZoneCreate(ZoneBase):
    pass


class ZoneResponse(ZoneBase):
    id: int
    status: str
    created_at: datetime.datetime

    class Config:
        from_attributes = True


# Alert Schemas
class AlertBase(BaseModel):
    alert_type: str
    severity: str
    camera_id: Optional[int] = None
    zone_id: Optional[str] = None
    person_id: Optional[int] = None
    title: str
    message: str
    metadata_json: Optional[Dict[str, Any]] = None


class AlertCreate(AlertBase):
    pass


class AlertResponse(AlertBase):
    id: int
    status: str
    timestamp: datetime.datetime
    resolved_at: Optional[datetime.datetime] = None
    resolved_by: Optional[str] = None

    class Config:
        from_attributes = True


# Fall Event Schemas
class FallEventResponse(BaseModel):
    id: int
    camera_id: Optional[int] = None
    person_id: int
    zone_id: str
    confidence: float
    duration_frames: int
    timestamp: datetime.datetime
    status: str
    snapshot_path: Optional[str] = None
    video_path: Optional[str] = None
    keypoints_summary: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True


# Monitoring & Detection Data Schemas
class Keypoint(BaseModel):
    x: float
    y: float
    confidence: float
    name: Optional[str] = None


class DetectedPerson(BaseModel):
    person_id: int
    bbox: List[float]  # [x1, y1, x2, y2]
    confidence: float
    zone: str
    status: str  # Standing, Walking, Running, Fallen
    is_fallen: bool = False
    fall_confidence: float = 0.0
    fall_duration_frames: int = 0
    keypoints: Optional[List[Keypoint]] = None
    dwell_time_seconds: float = 0.0
    entry_time: Optional[str] = None


class ZoneStatus(BaseModel):
    people: int
    density: str  # NORMAL, MEDIUM, HIGH, CRITICAL
    status: str   # SAFE, WARNING, DANGER
    percentage: float = 0.0
    capacity: int = 30


class FallAlertItem(BaseModel):
    person_id: int
    zone: str
    confidence: float
    duration_frames: int
    camera_id: Optional[int] = 1


# Real-time WebSocket Payload Schema (Section 13 Specification)
class MonitorWebSocketMessage(BaseModel):
    type: Optional[str] = "telemetry"
    mode: Optional[str] = "DEMO"
    timestamp: str
    camera_id: int
    people_count: int
    active_tracks: int
    fall_count: int
    density: str  # NORMAL, MEDIUM, HIGH
    status: str   # SAFE, WARNING, DANGER
    zones: Dict[str, ZoneStatus]
    falls: List[FallAlertItem]
    detections: Optional[List[DetectedPerson]] = []
    detected_people: Optional[List[DetectedPerson]] = []
    fps: Optional[float] = 30.0
    frame_number: Optional[int] = 0
    system_uptime_seconds: Optional[int] = 0


# Analytics Schemas
class AnalyticsOverview(BaseModel):
    total_people_today: int
    peak_crowd_count: int
    average_crowd_count: float
    total_falls_detected: int
    average_density: str
    most_crowded_zone: str
    most_frequent_alert_zone: str
    system_uptime_hours: float
    active_cameras: int
    total_alerts: int


class TimeSeriesDataPoint(BaseModel):
    time: str
    people_count: int
    density_index: float
    falls: int
    zone_a: Optional[int] = 0
    zone_b: Optional[int] = 0
    zone_c: Optional[int] = 0
    zone_d: Optional[int] = 0


class ReportGenerateRequest(BaseModel):
    title: Optional[str] = "CrowdSafe Operational Safety Report"
    report_type: str = "daily"  # daily, weekly, monthly, incident
    date_range: Optional[str] = "Last 24 Hours"
    camera_id: Optional[int] = None
    zone_id: Optional[str] = None


class MonitoringControlRequest(BaseModel):
    camera_id: int = 1
    source_type: str = "camera"  # camera, video, upload, simulation
    video_id: Optional[int] = None
    stream_url: Optional[str] = None
