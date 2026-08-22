import time
from typing import List, Dict, Any, Tuple
import numpy as np


def calculate_iou(boxA: List[float], boxB: List[float]) -> float:
    """Calculates Intersection over Union (IoU) between two bounding boxes [x1, y1, x2, y2]."""
    xA = max(boxA[0], boxB[0])
    yA = max(boxA[1], boxB[1])
    xB = min(boxA[2], boxB[2])
    yB = min(boxA[3], boxB[3])

    interArea = max(0, xB - xA) * max(0, yB - yA)
    boxAArea = max(0, boxA[2] - boxA[0]) * max(0, boxA[3] - boxA[1])
    boxBArea = max(0, boxB[2] - boxB[0]) * max(0, boxB[3] - boxB[1])

    denom = float(boxAArea + boxBArea - interArea)
    if denom <= 0:
        return 0.0
    return interArea / denom


class Track:
    """Represents a tracked person over time."""

    def __init__(self, track_id: int, bbox: List[float], confidence: float):
        self.track_id = track_id
        self.bbox = bbox
        self.confidence = confidence
        self.history = [bbox]
        self.hits = 1
        self.time_since_update = 0
        self.created_at = time.time()
        self.last_updated = time.time()
        self.is_active = True
        self.velocity = (0.0, 0.0)

    def update(self, bbox: List[float], confidence: float):
        # Calculate velocity based on center movement
        prev_cx = (self.bbox[0] + self.bbox[2]) / 2.0
        prev_cy = (self.bbox[1] + self.bbox[3]) / 2.0
        new_cx = (bbox[0] + bbox[2]) / 2.0
        new_cy = (bbox[1] + bbox[3]) / 2.0
        self.velocity = (new_cx - prev_cx, new_cy - prev_cy)

        self.bbox = bbox
        self.confidence = confidence
        self.history.append(bbox)
        if len(self.history) > 60:
            self.history.pop(0)
        self.hits += 1
        self.time_since_update = 0
        self.last_updated = time.time()

    def mark_missed(self):
        self.time_since_update += 1


class MultiPersonTracker:
    """
    Persistent Multi-Person Tracker implementing ByteTrack principles.
    Maintains persistent IDs across video frames with IoU cost matrix association.
    """

    def __init__(self, max_age: int = 30, min_hits: int = 3, iou_threshold: float = 0.3):
        self.max_age = max_age
        self.min_hits = min_hits
        self.iou_threshold = iou_threshold
        self.tracks: Dict[int, Track] = {}
        self.next_id = 1

    def update(self, detections: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Updates tracker state with new bounding boxes from detector.
        Returns tracked detections with persistent 'track_id'.
        """
        # Step 1: Increment time_since_update for existing tracks
        for track in self.tracks.values():
            track.mark_missed()

        det_boxes = [d["bbox"] for d in detections]
        det_confs = [d.get("confidence", 0.9) for d in detections]

        matched_tracks = set()
        matched_detections = set()

        # Step 2: Associate high-confidence detections with existing tracks via IoU
        if len(self.tracks) > 0 and len(det_boxes) > 0:
            track_ids = list(self.tracks.keys())
            track_boxes = [self.tracks[tid].bbox for tid in track_ids]

            # Build IoU matrix
            iou_matrix = np.zeros((len(track_boxes), len(det_boxes)), dtype=np.float32)
            for t_idx, t_box in enumerate(track_boxes):
                for d_idx, d_box in enumerate(det_boxes):
                    iou_matrix[t_idx, d_idx] = calculate_iou(t_box, d_box)

            # Greedy matching
            while True:
                if iou_matrix.size == 0:
                    break
                max_val = np.max(iou_matrix)
                if max_val < self.iou_threshold:
                    break
                t_idx, d_idx = np.unravel_index(np.argmax(iou_matrix), iou_matrix.shape)
                tid = track_ids[t_idx]

                self.tracks[tid].update(det_boxes[d_idx], det_confs[d_idx])
                matched_tracks.add(tid)
                matched_detections.add(d_idx)

                # Invalidate matched row and col
                iou_matrix[t_idx, :] = -1.0
                iou_matrix[:, d_idx] = -1.0

        # Step 3: Create new tracks for unmatched detections
        for d_idx, d_box in enumerate(det_boxes):
            if d_idx not in matched_detections:
                new_track = Track(self.next_id, d_box, det_confs[d_idx])
                self.tracks[self.next_id] = new_track
                matched_tracks.add(self.next_id)
                self.next_id += 1

        # Step 4: Remove dead tracks
        dead_ids = [
            tid for tid, track in self.tracks.items()
            if track.time_since_update > self.max_age
        ]
        for tid in dead_ids:
            del self.tracks[tid]

        # Step 5: Format active tracked objects
        tracked_results = []
        for tid, track in self.tracks.items():
            if track.time_since_update == 0:  # actively detected in this frame
                dwell_sec = round(time.time() - track.created_at, 1)
                speed = np.sqrt(track.velocity[0]**2 + track.velocity[1]**2)
                status = "Walking" if speed > 3.0 else "Standing"

                tracked_results.append({
                    "track_id": tid,
                    "bbox": track.bbox,
                    "confidence": track.confidence,
                    "dwell_time": dwell_sec,
                    "status": status,
                    "speed": speed,
                    "history": track.history[-15:],
                })

        return tracked_results
