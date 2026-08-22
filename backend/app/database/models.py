import datetime
from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    DateTime,
    Boolean,
    ForeignKey,
    Text,
    JSON,
)
from sqlalchemy.orm import relationship
from app.database.connection import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), default="operator")  # admin, supervisor, operator
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class Camera(Base):
    __tablename__ = "cameras"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    url = Column(String(255), nullable=False)  # RTSP URL, file path, or device index
    location = Column(String(100), default="Main Concourse")
    status = Column(String(20), default="active")  # active, offline, error, calibrating
    fps = Column(Integer, default=30)
    resolution = Column(String(20), default="1920x1080")
    zone_assignment = Column(String(50), default="Zone A, Zone B")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    zones = relationship("Zone", back_populates="camera", cascade="all, delete-orphan")
    fall_events = relationship("FallEvent", back_populates="camera")
    crowd_events = relationship("CrowdEvent", back_populates="camera")
    alerts = relationship("Alert", back_populates="camera")


class Zone(Base):
    __tablename__ = "zones"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), nullable=False)  # Zone A, Zone B, etc.
    camera_id = Column(Integer, ForeignKey("cameras.id", ondelete="CASCADE"), nullable=True)
    coordinates = Column(JSON, nullable=True)  # Polygon or normalized bbox [[x1,y1],[x2,y2]...]
    max_capacity = Column(Integer, default=30)
    warning_threshold = Column(Float, default=0.60)
    danger_threshold = Column(Float, default=0.85)
    status = Column(String(20), default="SAFE")  # SAFE, WARNING, DANGER
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    camera = relationship("Camera", back_populates="zones")


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    alert_type = Column(String(50), nullable=False)  # FALL_DETECTED, HIGH_DENSITY, CAMERA_OFFLINE, SYSTEM_WARNING
    severity = Column(String(20), default="CRITICAL")  # CRITICAL, HIGH, MEDIUM, LOW
    camera_id = Column(Integer, ForeignKey("cameras.id"), nullable=True)
    zone_id = Column(String(20), nullable=True)
    person_id = Column(Integer, nullable=True)
    title = Column(String(100), nullable=False)
    message = Column(Text, nullable=False)
    status = Column(String(20), default="ACTIVE")  # ACTIVE, ACKNOWLEDGED, RESOLVED
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    resolved_at = Column(DateTime, nullable=True)
    resolved_by = Column(String(50), nullable=True)
    metadata_json = Column(JSON, nullable=True)

    # Relationships
    camera = relationship("Camera", back_populates="alerts")


class FallEvent(Base):
    __tablename__ = "fall_events"

    id = Column(Integer, primary_key=True, index=True)
    camera_id = Column(Integer, ForeignKey("cameras.id"), nullable=True)
    person_id = Column(Integer, nullable=False)
    zone_id = Column(String(20), default="A")
    confidence = Column(Float, default=0.90)
    duration_frames = Column(Integer, default=15)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    status = Column(String(20), default="CONFIRMED")  # POSSIBLE, CONFIRMED, FALSE_ALARM, RESOLVED
    snapshot_path = Column(String(255), nullable=True)
    video_path = Column(String(255), nullable=True)
    keypoints_summary = Column(JSON, nullable=True)

    # Relationships
    camera = relationship("Camera", back_populates="fall_events")


class CrowdEvent(Base):
    __tablename__ = "crowd_events"

    id = Column(Integer, primary_key=True, index=True)
    camera_id = Column(Integer, ForeignKey("cameras.id"), nullable=True)
    zone_id = Column(String(20), nullable=False)
    people_count = Column(Integer, nullable=False)
    density_level = Column(String(20), default="NORMAL")  # NORMAL, MEDIUM, HIGH, CRITICAL
    threshold = Column(Float, default=0.60)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)

    # Relationships
    camera = relationship("Camera", back_populates="crowd_events")


class DensityHistory(Base):
    __tablename__ = "density_history"

    id = Column(Integer, primary_key=True, index=True)
    camera_id = Column(Integer, nullable=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    total_people = Column(Integer, default=0)
    active_tracks = Column(Integer, default=0)
    danger_count = Column(Integer, default=0)
    status = Column(String(20), default="SAFE")
    zone_data = Column(JSON, nullable=True)  # Snapshot of each zone count & density


class Video(Base):
    __tablename__ = "videos"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    original_name = Column(String(255), nullable=False)
    file_path = Column(String(255), nullable=False)
    output_video_path = Column(String(255), nullable=True)
    report_json_path = Column(String(255), nullable=True)
    report_md_path = Column(String(255), nullable=True)
    file_size_mb = Column(Float, default=0.0)
    status = Column(String(20), default="UPLOADED")  # UPLOADED, QUEUED, PROCESSING, COMPLETED, FAILED, STOPPED
    duration_seconds = Column(Float, default=0.0)
    resolution = Column(String(20), default="1280x720")
    fps = Column(Float, default=25.0)
    total_frames = Column(Integer, default=0)
    processed_frames = Column(Integer, default=0)
    processing_fps = Column(Float, default=0.0)
    progress_percentage = Column(Float, default=0.0)
    
    # Statistical aggregates
    peak_people = Column(Integer, default=0)
    average_people = Column(Float, default=0.0)
    unique_tracks = Column(Integer, default=0)
    fall_candidates = Column(Integer, default=0)
    confirmed_falls = Column(Integer, default=0)
    total_alerts = Column(Integer, default=0)
    peak_density = Column(String(20), default="NORMAL")
    overall_risk = Column(String(20), default="SAFE")
    error_message = Column(Text, nullable=True)

    uploaded_at = Column(DateTime, default=datetime.datetime.utcnow)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)


class SystemLog(Base):
    __tablename__ = "system_logs"

    id = Column(Integer, primary_key=True, index=True)
    level = Column(String(20), default="INFO")  # INFO, WARNING, ERROR, CRITICAL
    source = Column(String(50), default="AI_ENGINE")
    message = Column(Text, nullable=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    extra_data = Column(JSON, nullable=True)


class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(100), nullable=False)
    report_type = Column(String(30), default="daily")  # daily, weekly, monthly, incident
    date_range = Column(String(50), default="Last 24 Hours")
    generated_at = Column(DateTime, default=datetime.datetime.utcnow)
    metrics_summary = Column(JSON, nullable=True)
    file_path = Column(String(255), nullable=True)
