import os
import logging
from typing import Dict, Any, Optional

logger = logging.getLogger(__name__)


def resolve_model_path(path: Optional[str]) -> Optional[str]:
    """Resolves relative and absolute paths for model files without hardcoding."""
    if not path:
        return None
    if os.path.isfile(path):
        return os.path.abspath(path)

    # Check relative to backend/
    base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    candidate1 = os.path.join(base_dir, path)
    if os.path.isfile(candidate1):
        return candidate1

    candidate2 = os.path.join(base_dir, "models", os.path.basename(path))
    if os.path.isfile(candidate2):
        return candidate2

    return None


class ModelManager:
    """
    Central Model Manager abstraction.
    Manages discovery, loading, and runtime health of AI model weights (*.pt)
    without triggering unexpected network downloads.
    """

    def __init__(self):
        self.device = self._detect_device()
        self.person_model = None
        self.pose_model = None
        self.fall_model = None
        self.reload_config()

    def reload_config(self):
        """Reloads model paths from app configuration."""
        from app.config import settings
        self.person_model_path = getattr(settings, "MODEL_PATH", None) or settings.DETECTOR_MODEL_PATH
        self.pose_model_path = getattr(settings, "POSE_MODEL_PATH", None) or "models/pose_model.pt"
        self.fall_model_path = getattr(settings, "FALL_MODEL_PATH", None) or settings.CUSTOM_FALL_MODEL_PATH

    def _detect_device(self) -> str:
        """Detects whether CUDA GPU or CPU is available."""
        try:
            import torch
            if torch.cuda.is_available():
                return f"cuda:0 ({torch.cuda.get_device_name(0)})"
            return "cpu"
        except Exception:
            return "cpu"

    def is_model_present(self, path: Optional[str]) -> bool:
        """Checks if a model file actually exists locally without downloading."""
        return resolve_model_path(path) is not None

    def load_person_detector(self) -> Optional[Any]:
        """Loads person detection model if local .pt weights exist."""
        resolved = resolve_model_path(self.person_model_path)
        if not resolved:
            logger.info(f"Person detection model not found at '{self.person_model_path}'.")
            return None

        try:
            from ultralytics import YOLO
            logger.info(f"Loading person detection model from {resolved} onto {self.device}...")
            self.person_model = YOLO(resolved)
            if self.device.startswith("cuda"):
                self.person_model.to("cuda:0")
            return self.person_model
        except Exception as e:
            logger.error(f"Failed to load person model from {resolved}: {e}")
            self.person_model = None
            return None

    def load_pose_estimator(self) -> Optional[Any]:
        """Loads pose estimation model if local .pt weights exist."""
        resolved = resolve_model_path(self.pose_model_path)
        if not resolved:
            logger.info(f"Pose estimation model not found at '{self.pose_model_path}'.")
            return None

        try:
            from ultralytics import YOLO
            logger.info(f"Loading pose model from {resolved} onto {self.device}...")
            self.pose_model = YOLO(resolved)
            if self.device.startswith("cuda"):
                self.pose_model.to("cuda:0")
            return self.pose_model
        except Exception as e:
            logger.error(f"Failed to load pose model from {resolved}: {e}")
            self.pose_model = None
            return None

    def load_fall_detector(self) -> Optional[Any]:
        """Loads custom trained fall model if local .pt weights exist."""
        resolved = resolve_model_path(self.fall_model_path)
        if not resolved:
            logger.info("Custom fall model weights not present. Using Temporal Pose & Aspect-Ratio Heuristic.")
            return None

        try:
            from ultralytics import YOLO
            logger.info(f"Loading custom fall model from {resolved}...")
            self.fall_model = YOLO(resolved)
            if self.device.startswith("cuda"):
                self.fall_model.to("cuda:0")
            return self.fall_model
        except Exception as e:
            logger.error(f"Failed to load custom fall model from {resolved}: {e}")
            self.fall_model = None
            return None

    def get_status(self) -> Dict[str, Any]:
        """Returns comprehensive status of all configured AI models and execution device."""
        self.reload_config()
        person_exists = self.is_model_present(self.person_model_path)
        pose_exists = self.is_model_present(self.pose_model_path)
        fall_exists = self.is_model_present(self.fall_model_path)

        all_ready = person_exists and pose_exists

        return {
            "device": self.device,
            "cuda_available": self.device.startswith("cuda"),
            "all_models_ready": all_ready,
            "active_mode": "LIVE_AI" if all_ready else "DEMO_MODE",
            "models": {
                "person_detector": {
                    "configured_path": self.person_model_path,
                    "resolved_path": resolve_model_path(self.person_model_path),
                    "exists": person_exists,
                    "loaded": self.person_model is not None or person_exists,
                    "status": "READY" if person_exists else "NOT_CONFIGURED"
                },
                "pose_estimator": {
                    "configured_path": self.pose_model_path,
                    "resolved_path": resolve_model_path(self.pose_model_path),
                    "exists": pose_exists,
                    "loaded": self.pose_model is not None or pose_exists,
                    "status": "READY" if pose_exists else "NOT_CONFIGURED"
                },
                "fall_detector": {
                    "configured_path": self.fall_model_path,
                    "resolved_path": resolve_model_path(self.fall_model_path),
                    "exists": fall_exists,
                    "loaded": self.fall_model is not None,
                    "status": "CUSTOM_MODEL_READY" if fall_exists else "TEMPORAL_HEURISTIC_ACTIVE"
                }
            },
            "notice": None if all_ready else "AI models are not configured. Add .pt files to backend/models/."
        }


# Global singleton instance
model_manager = ModelManager()
