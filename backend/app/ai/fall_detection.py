import os
import math
import logging
from typing import List, Dict, Any, Optional
import numpy as np
from app.config import settings

logger = logging.getLogger(__name__)


class FallDetector:
    """
    Fall Detection Engine.
    Supports dual operating modes:
    1. Dedicated Custom Fall Model (models/fall_model.pt or models/best.pt) if weights are present.
    2. Advanced Temporal Keypoint & Aspect-Ratio Heuristic (15-frame confirmation window).
    """

    def __init__(self, confirmation_frames: int = None, custom_model_path: Optional[str] = None):
        self.confirmation_frames = confirmation_frames or settings.FALL_CONFIRMATION_FRAMES
        self.custom_model_path = custom_model_path or getattr(settings, "FALL_MODEL_PATH", None) or settings.CUSTOM_FALL_MODEL_PATH

        # Per-person temporal history: track_id -> dict(frame_count, is_confirmed, confidence, history)
        self.person_fall_states: Dict[int, Dict[str, Any]] = {}
        self.custom_model = None
        self._is_custom_model_loaded = False
        self._try_load_custom_model()

    def _try_load_custom_model(self):
        """Attempts to load custom trained fall detection model if local .pt weights exist."""
        candidate_paths = [
            self.custom_model_path,
            "models/fall_model.pt",
            "models/best.pt",
            os.path.join(os.path.dirname(__file__), "../../models/fall_model.pt"),
            os.path.join(os.path.dirname(__file__), "../../models/best.pt")
        ]

        valid_path = None
        for p in candidate_paths:
            if p and (os.path.isfile(os.path.abspath(p)) or os.path.isfile(p)):
                valid_path = os.path.abspath(p) if os.path.isfile(os.path.abspath(p)) else p
                break

        if not valid_path:
            logger.info("Dedicated fall model weights not present. Using Temporal Pose & Aspect-Ratio Heuristic.")
            self.custom_model = None
            self._is_custom_model_loaded = False
            return

        try:
            from ultralytics import YOLO
            logger.info(f"Loading custom fall detection model from {valid_path}...")
            self.custom_model = YOLO(valid_path)
            self._is_custom_model_loaded = True
            logger.info("Custom fall model loaded successfully.")
        except Exception as e:
            logger.warning(f"Could not load custom fall model from {valid_path} ({e}). Falling back to heuristic.")
            self.custom_model = None
            self._is_custom_model_loaded = False

    def analyze_person(
        self,
        track_id: int,
        bbox: List[float],
        keypoints: Optional[List[Dict[str, Any]]] = None,
        frame: Optional[np.ndarray] = None
    ) -> Dict[str, Any]:
        """
        Analyzes a single tracked individual across video frames.
        Returns:
            {
                "is_fallen": bool,
                "is_possible_fall": bool,
                "fall_confidence": float,
                "duration_frames": int,
                "orientation_angle": float,
                "aspect_ratio": float,
                "detection_mode": "custom_model" | "temporal_heuristic",
                "reason": str
            }
        """
        x1, y1, x2, y2 = bbox
        width = max(1.0, x2 - x1)
        height = max(1.0, y2 - y1)
        aspect_ratio = width / height

        # Initialize state for new tracks
        if track_id not in self.person_fall_states:
            self.person_fall_states[track_id] = {
                "fall_frame_counter": 0,
                "is_confirmed": False,
                "confidence": 0.0,
                "max_consecutive_frames": 0,
                "status": "Standing"
            }

        state = self.person_fall_states[track_id]

        is_fall_frame = False
        calculated_conf = 0.0
        orientation_angle = 90.0
        reason = "Normal posture"
        mode_used = "temporal_heuristic"

        # Check if custom fall model is active and can run on crop
        if self._is_custom_model_loaded and self.custom_model is not None and frame is not None:
            try:
                ih, iw = frame.shape[:2]
                cx1, cy1 = max(0, int(x1)), max(0, int(y1))
                cx2, cy2 = min(iw, int(x2)), min(ih, int(y2))
                if cx2 > cx1 and cy2 > cy1:
                    crop = frame[cy1:cy2, cx1:cx2]
                    res = self.custom_model.predict(source=crop, verbose=False)
                    if res and len(res) > 0:
                        mode_used = "custom_model"
                        # Inspect prediction confidence
                        if hasattr(res[0], "probs") and res[0].probs is not None:
                            top1 = int(res[0].probs.top1)
                            top1conf = float(res[0].probs.top1conf)
                            names = res[0].names or {}
                            cls_name = str(names.get(top1, "")).lower()
                            if any(f in cls_name for f in ["fall", "fallen", "falling"]) and top1conf > 0.60:
                                is_fall_frame = True
                                calculated_conf = top1conf
                                reason = f"Custom model classified as {cls_name} ({round(top1conf*100)}%)"
            except Exception as e:
                logger.debug(f"Custom fall model inference error on track {track_id}: {e}")

        # Fallback / Dual check with Temporal Pose Heuristic
        enable_heuristic = getattr(settings, "ENABLE_FALL_HEURISTIC", True)
        aspect_ratio_thresh = getattr(settings, "ASPECT_RATIO_THRESHOLD", 1.05)
        torso_angle_thresh = getattr(settings, "TORSO_ANGLE_THRESHOLD", 38.0)

        if not is_fall_frame and enable_heuristic:
            mode_used = "temporal_heuristic"
            # 1. Aspect Ratio Heuristic (Width / Height >= threshold for recumbent)
            is_horizontal_bbox = aspect_ratio >= aspect_ratio_thresh

            # 2. Keypoint Pose Heuristic
            pose_indicates_fall = False
            if keypoints and len(keypoints) >= 13:
                kpt_dict = {k["name"]: (k["x"], k["y"], k.get("confidence", 0.0)) for k in keypoints if isinstance(k, dict) and "name" in k}

                ls = kpt_dict.get("left_shoulder")
                rs = kpt_dict.get("right_shoulder")
                lh = kpt_dict.get("left_hip")
                rh = kpt_dict.get("right_hip")

                if ls and rs and lh and rh:
                    s_mid_x = (ls[0] + rs[0]) / 2.0
                    s_mid_y = (ls[1] + rs[1]) / 2.0
                    h_mid_x = (lh[0] + rh[0]) / 2.0
                    h_mid_y = (lh[1] + rh[1]) / 2.0

                    dx = s_mid_x - h_mid_x
                    dy = s_mid_y - h_mid_y

                    # Angle with horizontal plane (0 deg = flat on ground, 90 deg = upright)
                    angle_rad = math.atan2(abs(dy), abs(dx))
                    orientation_angle = math.degrees(angle_rad)

                    if orientation_angle < torso_angle_thresh:
                        pose_indicates_fall = True

            is_fall_frame = is_horizontal_bbox or (pose_indicates_fall and aspect_ratio > 0.85)
            if is_fall_frame:
                calculated_conf = min(0.98, 0.70 + (0.02 * min(state["fall_frame_counter"], 15)))
                if is_horizontal_bbox and pose_indicates_fall:
                    calculated_conf = min(0.99, calculated_conf + 0.10)
                reason = "Torso angle & aspect ratio threshold breached"

        # Multi-frame temporal confirmation
        if is_fall_frame:
            state["fall_frame_counter"] += 1
            state["confidence"] = calculated_conf
        else:
            # Decay counter smoothly
            state["fall_frame_counter"] = max(0, state["fall_frame_counter"] - 2)
            if state["fall_frame_counter"] == 0:
                state["confidence"] = 0.0

        is_confirmed = state["fall_frame_counter"] >= self.confirmation_frames
        is_possible = state["fall_frame_counter"] >= 5

        state["is_confirmed"] = is_confirmed
        state["status"] = "Fallen" if is_confirmed else ("Possible Fall" if is_possible else "Active")

        return {
            "is_fallen": is_confirmed,
            "is_possible_fall": is_possible,
            "fall_confidence": round(state["confidence"], 2),
            "duration_frames": state["fall_frame_counter"],
            "orientation_angle": round(orientation_angle, 1),
            "aspect_ratio": round(aspect_ratio, 2),
            "detection_mode": mode_used,
            "reason": reason if is_confirmed else "Normal posture"
        }

    def reset_track(self, track_id: int):
        """Cleans up state when track leaves the scene."""
        if track_id in self.person_fall_states:
            del self.person_fall_states[track_id]
