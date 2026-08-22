import os
from typing import List, Union, Optional
from pydantic_settings import BaseSettings
from pydantic import field_validator


class Settings(BaseSettings):
    PROJECT_NAME: str = "CrowdSafe AI"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = "crowdsafe_ai_super_secret_jwt_key_for_production_use"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    HOST: str = "0.0.0.0"
    PORT: int = 8000
    DEBUG: bool = True
    CORS_ORIGINS: Union[List[str], str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ]

    DATABASE_URL: str = "sqlite:///./crowdsafe.db"

    # AI Mode & Configuration
    AI_MODE: str = "demo"  # "demo" or "live"
    MODEL_PATH: Optional[str] = "models/person_model.pt"
    POSE_MODEL_PATH: Optional[str] = "models/pose_model.pt"
    FALL_MODEL_PATH: Optional[str] = "models/fall_model.pt"

    # Aliases for backward compatibility
    FALL_CONFIRMATION_FRAMES: int = 15
    ENABLE_FALL_HEURISTIC: bool = True
    ASPECT_RATIO_THRESHOLD: float = 1.05
    TORSO_ANGLE_THRESHOLD: float = 38.0
    DETECTION_CONFIDENCE: float = 0.35
    POSE_CONFIDENCE: float = 0.50
    IMAGE_SIZE: int = 640
    ALERT_COOLDOWN_SECONDS: int = 15
    TRACKER_TYPE: str = "bytetrack"

    # Thresholds
    ZONE_WARNING_DENSITY: float = 0.60
    ZONE_DANGER_DENSITY: float = 0.85
    ZONE_CAPACITIES: dict = {
        "A": 30,
        "B": 25,
        "C": 20,
        "D": 15,
    }

    # Directories
    DATA_DIR: str = "../data"
    SNAPSHOT_DIR: str = "../data/snapshots"
    VIDEO_DIR: str = "../data/videos"
    OUTPUT_DIR: str = "../outputs"

    @field_validator("CORS_ORIGINS", mode="before")
    def parse_cors_origins(cls, v):
        if isinstance(v, str):
            import json
            try:
                return json.loads(v)
            except Exception:
                return [origin.strip() for origin in v.split(",")]
        return v

    class Config:
        case_sensitive = True
        env_file = ".env"
        extra = "allow"


settings = Settings()

# Ensure directories exist
for path in [settings.DATA_DIR, settings.SNAPSHOT_DIR, settings.VIDEO_DIR, settings.OUTPUT_DIR]:
    os.makedirs(path, exist_ok=True)
