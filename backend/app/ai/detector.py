import os
import logging
from typing import List, Dict, Any, Optional
import numpy as np

logger = logging.getLogger(__name__)


class PersonDetector:
    """
    YOLO Person Detector Abstraction.
    Dynamically identifies and filters for the 'person' / 'human' class from model.names.
    Runs frame-by-frame inference on video streams.
    """

    def __init__(self, model_path: Optional[str] = "models/person_model.pt", conf_threshold: float = 0.45):
        self.model_path = model_path
        self.conf_threshold = conf_threshold
        self.model = None
        self.person_class_id: Optional[int] = None
        self._is_loaded = False
        self._load_attempted = False

    def load_model(self, custom_path: Optional[str] = None) -> bool:
        """Safely loads model only if local .pt weights file actually exists."""
        if custom_path:
            self.model_path = custom_path
            self._load_attempted = False

        if self._load_attempted:
            return self._is_loaded
        self._load_attempted = True

        if not self.model_path:
            self._is_loaded = False
            return False

        from app.ai.model_manager import resolve_model_path
        resolved_path = resolve_model_path(self.model_path)
        if not resolved_path:
            logger.info(f"Person model file '{self.model_path}' not found locally. Skipping download.")
            self._is_loaded = False
            return False

        try:
            from ultralytics import YOLO
            target = resolved_path if os.path.isfile(resolved_path) else self.model_path
            logger.info(f"Loading Person Detection model from {target}...")
            self.model = YOLO(target)
            self._is_loaded = True

            # Inspect model.names to dynamically identify the person class
            self.person_class_id = self._resolve_person_class_id()
            logger.info(f"Person model loaded successfully. Person class ID: {self.person_class_id}")
            return True
        except Exception as e:
            logger.error(f"Failed to load person model from {self.model_path}: {e}")
            self.model = None
            self._is_loaded = False
            return False

    def _resolve_person_class_id(self) -> int:
        """Inspects model.names to find the class ID for 'person'/'human' without hardcoding."""
        if not self.model or not hasattr(self.model, "names"):
            return 0

        names = self.model.names
        if isinstance(names, dict):
            for cls_id, cls_name in names.items():
                if str(cls_name).strip().lower() in ["person", "human", "pedestrian"]:
                    return int(cls_id)
            # Default to first class if no explicit match
            return int(list(names.keys())[0]) if names else 0
        elif isinstance(names, list):
            for cls_id, cls_name in enumerate(names):
                if str(cls_name).strip().lower() in ["person", "human", "pedestrian"]:
                    return cls_id
            return 0
        return 0

    def detect(self, frame: np.ndarray, is_demo_fallback: bool = False) -> List[Dict[str, Any]]:
        """
        Detects persons in the given OpenCV/NumPy BGR frame.
        Returns a list of dicts:
        [
            {
                "bbox": [x1, y1, x2, y2],
                "confidence": 0.89,
                "class_id": 0,
                "class_name": "person"
            }, ...
        ]
        """
        if not self._is_loaded and not self._load_attempted:
            self.load_model()

        if not self._is_loaded or self.model is None:
            if is_demo_fallback:
                return self._synthetic_detect(frame)
            return []

        try:
            cls_filter = [self.person_class_id] if self.person_class_id is not None else [0]
            results = self.model.predict(
                source=frame,
                classes=cls_filter,
                conf=self.conf_threshold,
                verbose=False
            )
            detections = []
            if results and len(results) > 0:
                boxes = results[0].boxes
                for box in boxes:
                    xyxy = box.xyxy[0].cpu().numpy().tolist()
                    conf = float(box.conf[0].cpu().numpy())
                    cls_id = int(box.cls[0].cpu().numpy())
                    detections.append({
                        "bbox": [float(xyxy[0]), float(xyxy[1]), float(xyxy[2]), float(xyxy[3])],
                        "confidence": conf,
                        "class_id": cls_id,
                        "class_name": "person"
                    })
            return detections
        except Exception as e:
            logger.error(f"Error during person model inference: {e}")
            if is_demo_fallback:
                return self._synthetic_detect(frame)
            return []

    def _synthetic_detect(self, frame: np.ndarray) -> List[Dict[str, Any]]:
        """Generates deterministic mock person detections based on frame shape in demo mode."""
        if frame is None:
            h, w = 720, 1280
        else:
            h, w = frame.shape[:2]

        return [
            {"bbox": [w * 0.15, h * 0.35, w * 0.25, h * 0.85], "confidence": 0.92, "class_id": 0, "class_name": "person"},
            {"bbox": [w * 0.35, h * 0.40, w * 0.45, h * 0.90], "confidence": 0.88, "class_id": 0, "class_name": "person"},
            {"bbox": [w * 0.55, h * 0.30, w * 0.65, h * 0.80], "confidence": 0.94, "class_id": 0, "class_name": "person"},
            {"bbox": [w * 0.75, h * 0.45, w * 0.85, h * 0.95], "confidence": 0.86, "class_id": 0, "class_name": "person"},
        ]
