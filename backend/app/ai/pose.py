import os
import logging
from typing import List, Dict, Any, Optional
import numpy as np

logger = logging.getLogger(__name__)

KEYPOINT_NAMES = [
    "nose", "left_eye", "right_eye", "left_ear", "right_ear",
    "left_shoulder", "right_shoulder", "left_elbow", "right_elbow",
    "left_wrist", "right_wrist", "left_hip", "right_hip",
    "left_knee", "right_knee", "left_ankle", "right_ankle"
]

SKELETON_EDGES = [
    (0, 1), (0, 2), (1, 3), (2, 4),      # Facial
    (5, 6),                              # Shoulders
    (5, 7), (7, 9),                      # Left arm
    (6, 8), (8, 10),                     # Right arm
    (5, 11), (6, 12),                    # Torso sides
    (11, 12),                            # Hips
    (11, 13), (13, 15),                  # Left leg
    (12, 14), (14, 16)                   # Right leg
]


def bbox_iou(boxA: List[float], boxB: List[float]) -> float:
    """Computes Intersection over Union (IoU) between two bounding boxes [x1, y1, x2, y2]."""
    xA = max(boxA[0], boxB[0])
    yA = max(boxA[1], boxB[1])
    xB = min(boxA[2], boxB[2])
    yB = min(boxA[3], boxB[3])

    interArea = max(0.0, xB - xA) * max(0.0, yB - yA)
    boxAArea = max(1e-5, (boxA[2] - boxA[0]) * (boxA[3] - boxA[1]))
    boxBArea = max(1e-5, (boxB[2] - boxB[0]) * (boxB[3] - boxB[1]))

    return interArea / float(boxAArea + boxBArea - interArea)


class PoseEstimator:
    """
    YOLO-Pose Body Pose & Keypoint Estimator Abstraction.
    Extracts 17 COCO keypoints per individual and associates them with active ByteTrack tracks.
    """

    def __init__(self, model_path: Optional[str] = "models/pose_model.pt", conf_threshold: float = 0.40):
        self.model_path = model_path
        self.conf_threshold = conf_threshold
        self.model = None
        self._is_loaded = False
        self._load_attempted = False

    def load_model(self, custom_path: Optional[str] = None) -> bool:
        """Loads pose model only if local .pt weights file exists on disk."""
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
            logger.info(f"Pose model file '{self.model_path}' not found locally. Skipping download.")
            self._is_loaded = False
            return False

        try:
            from ultralytics import YOLO
            target = resolved_path if os.path.isfile(resolved_path) else self.model_path
            logger.info(f"Loading Pose model from {target}...")
            self.model = YOLO(target)
            self._is_loaded = True
            logger.info("Pose model loaded successfully.")
            return True
        except Exception as e:
            logger.error(f"Failed to load pose model from {self.model_path}: {e}")
            self.model = None
            self._is_loaded = False
            return False

    def estimate_pose(
        self,
        frame: np.ndarray,
        tracked_persons: Optional[List[Dict[str, Any]]] = None,
        is_demo_fallback: bool = False
    ) -> List[Dict[str, Any]]:
        """
        Estimates 17 body keypoints for all detected individuals and matches
        them spatially with active tracked persons.
        """
        if not self._is_loaded and not self._load_attempted:
            self.load_model()

        if not self._is_loaded or self.model is None:
            if is_demo_fallback:
                return self._synthetic_pose(frame, tracked_persons)
            return []

        try:
            results = self.model.predict(
                source=frame,
                conf=self.conf_threshold,
                verbose=False
            )
            raw_poses = []
            if results and len(results) > 0 and results[0].keypoints is not None:
                kpts_data = results[0].keypoints.data.cpu().numpy()  # [N, 17, 3] or [N, 17, 2]
                boxes_data = results[0].boxes.xyxy.cpu().numpy() if results[0].boxes is not None else []

                for idx, kpts in enumerate(kpts_data):
                    keypoints_list = []
                    for k_idx, pt in enumerate(kpts):
                        x, y = float(pt[0]), float(pt[1])
                        conf = float(pt[2]) if len(pt) > 2 else 0.85
                        keypoints_list.append({
                            "name": KEYPOINT_NAMES[k_idx] if k_idx < len(KEYPOINT_NAMES) else f"pt_{k_idx}",
                            "x": x,
                            "y": y,
                            "confidence": conf
                        })

                    bbox = boxes_data[idx].tolist() if idx < len(boxes_data) else [0, 0, 0, 0]
                    raw_poses.append({
                        "bbox": bbox,
                        "keypoints": keypoints_list
                    })

            # Match raw pose keypoints to tracked_persons by highest IoU overlap
            matched_poses = []
            tracks = tracked_persons or []

            for track in tracks:
                t_bbox = track.get("bbox", [0, 0, 0, 0])
                best_iou = 0.15
                best_kpts = None

                for p in raw_poses:
                    iou = bbox_iou(t_bbox, p["bbox"])
                    if iou > best_iou:
                        best_iou = iou
                        best_kpts = p["keypoints"]

                matched_poses.append({
                    "person_id": track.get("track_id"),
                    "bbox": t_bbox,
                    "keypoints": best_kpts
                })

            return matched_poses

        except Exception as e:
            logger.error(f"Error in pose estimation inference: {e}")
            if is_demo_fallback:
                return self._synthetic_pose(frame, tracked_persons)
            return []

    def _synthetic_pose(self, frame: np.ndarray, detections: Optional[List[Dict[str, Any]]] = None) -> List[Dict[str, Any]]:
        """Generates synthetic 17-point keypoint skeleton aligned to bounding boxes for demo."""
        poses = []
        dets = detections or []
        for idx, det in enumerate(dets):
            bbox = det.get("bbox", [100, 100, 200, 300])
            x1, y1, x2, y2 = bbox
            w = max(10, x2 - x1)
            h = max(10, y2 - y1)
            cx = (x1 + x2) / 2

            pts = [
                {"name": "nose", "x": cx, "y": y1 + h * 0.1, "confidence": 0.95},
                {"name": "left_eye", "x": cx - w * 0.08, "y": y1 + h * 0.08, "confidence": 0.92},
                {"name": "right_eye", "x": cx + w * 0.08, "y": y1 + h * 0.08, "confidence": 0.92},
                {"name": "left_ear", "x": cx - w * 0.15, "y": y1 + h * 0.10, "confidence": 0.88},
                {"name": "right_ear", "x": cx + w * 0.15, "y": y1 + h * 0.10, "confidence": 0.88},
                {"name": "left_shoulder", "x": cx - w * 0.25, "y": y1 + h * 0.22, "confidence": 0.94},
                {"name": "right_shoulder", "x": cx + w * 0.25, "y": y1 + h * 0.22, "confidence": 0.94},
                {"name": "left_elbow", "x": cx - w * 0.32, "y": y1 + h * 0.40, "confidence": 0.89},
                {"name": "right_elbow", "x": cx + w * 0.32, "y": y1 + h * 0.40, "confidence": 0.89},
                {"name": "left_wrist", "x": cx - w * 0.35, "y": y1 + h * 0.55, "confidence": 0.87},
                {"name": "right_wrist", "x": cx + w * 0.35, "y": y1 + h * 0.55, "confidence": 0.87},
                {"name": "left_hip", "x": cx - w * 0.18, "y": y1 + h * 0.55, "confidence": 0.93},
                {"name": "right_hip", "x": cx + w * 0.18, "y": y1 + h * 0.55, "confidence": 0.93},
                {"name": "left_knee", "x": cx - w * 0.18, "y": y1 + h * 0.75, "confidence": 0.91},
                {"name": "right_knee", "x": cx + w * 0.18, "y": y1 + h * 0.75, "confidence": 0.91},
                {"name": "left_ankle", "x": cx - w * 0.18, "y": y1 + h * 0.95, "confidence": 0.90},
                {"name": "right_ankle", "x": cx + w * 0.18, "y": y1 + h * 0.95, "confidence": 0.90},
            ]
            poses.append({
                "person_id": det.get("track_id", idx),
                "bbox": bbox,
                "keypoints": pts
            })
        return poses
