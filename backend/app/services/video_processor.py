import asyncio
import time
import os
import logging
from typing import Dict, Any, Optional, Callable
import numpy as np

from app.config import settings
from app.ai.detector import PersonDetector
from app.ai.pose import PoseEstimator
from app.ai.tracker import MultiPersonTracker
from app.ai.fall_detection import FallDetector
from app.ai.crowd_density import CrowdDensityEngine
from app.ai.risk_engine import RiskEngine
from app.ai.alert_engine import AlertEngine
from app.ai.model_manager import model_manager
from app.services.demo_simulator import DemoSimulator

logger = logging.getLogger(__name__)


class VideoProcessor:
    """
    Video Processing & Real-Time AI Orchestration Pipeline.
    Streams video frames without loading entire files into RAM, executing:
    Video Frame -> PersonDetector -> ByteTrack -> PoseEstimator -> FallDetector -> CrowdDensity -> RiskEngine -> AlertEngine -> WebSocket.
    """

    def __init__(self, camera_id: int = 1):
        self.camera_id = camera_id
        self.is_running = False
        self.is_paused = False
        self.source_path: Optional[str] = None
        self.source_type: str = "simulation"  # simulation, file, rtsp, camera
        self.ai_mode: str = getattr(settings, "AI_MODE", "demo").lower()  # "demo" or "live"

        # Initialize AI Modules
        self.detector = PersonDetector(
            model_path=getattr(settings, "MODEL_PATH", None) or settings.DETECTOR_MODEL_PATH,
            conf_threshold=settings.DETECTION_CONFIDENCE
        )
        self.pose_estimator = PoseEstimator(
            model_path=getattr(settings, "POSE_MODEL_PATH", None) or "models/yolov8m-pose.pt",
            conf_threshold=settings.POSE_CONFIDENCE
        )
        self.tracker = MultiPersonTracker()
        self.fall_detector = FallDetector(
            confirmation_frames=settings.FALL_CONFIRMATION_FRAMES,
            custom_model_path=getattr(settings, "FALL_MODEL_PATH", None) or settings.CUSTOM_FALL_MODEL_PATH
        )
        self.density_engine = CrowdDensityEngine()
        self.risk_engine = RiskEngine()
        self.alert_engine = AlertEngine()
        self.simulator = DemoSimulator()

        self.last_frame_time = time.time()
        self.fps = 30.0
        self.frame_count = 0
        self.start_time = time.time()

        self._cap = None

    def set_mode(self, mode: str):
        """Switches operating mode dynamically ('demo' or 'live')."""
        self.ai_mode = mode.lower()
        logger.info(f"VideoProcessor mode set to: {self.ai_mode.upper()}")

    async def start(
        self,
        source_type: str = "simulation",
        source_path: Optional[str] = None,
        broadcast_callback: Optional[Callable[[Dict[str, Any]], Any]] = None
    ):
        """Starts video processing loop."""
        self.is_running = True
        self.is_paused = False
        self.source_type = source_type
        self.source_path = source_path
        self.start_time = time.time()
        logger.info(f"VideoProcessor started for camera {self.camera_id} (source: {source_type}, mode: {self.ai_mode})")

        # Attempt to load models if in live mode or requested
        if self.ai_mode == "live" or source_type in ["file", "rtsp", "camera"]:
            self.detector.load_model()
            self.pose_estimator.load_model()

        # Initialize OpenCV VideoCapture if physical source specified or default crowd video exists
        actual_source = source_path
        if not actual_source:
            candidates = [
                "data/videos/crowd_monitoring_validation.mp4",
                "../data/videos/crowd_monitoring_validation.mp4",
                os.path.join(os.path.dirname(__file__), "../../../data/videos/crowd_monitoring_validation.mp4")
            ]
            for c in candidates:
                if os.path.isfile(c):
                    actual_source = os.path.abspath(c)
                    break

        if actual_source and (os.path.isfile(actual_source) or actual_source.startswith("rtsp") or actual_source.isdigit()):
            try:
                import cv2
                src = int(actual_source) if actual_source.isdigit() else actual_source
                self._cap = cv2.VideoCapture(src)
                logger.info(f"VideoProcessor opened video source: {actual_source}")
            except Exception as e:
                logger.warning(f"Could not open video source {actual_source}: {e}")
                self._cap = None

        try:
            while self.is_running:
                if self.is_paused:
                    await asyncio.sleep(0.5)
                    continue

                t0 = time.time()

                if self.ai_mode == "demo":
                    payload = self.simulator.get_next_telemetry(self.camera_id)
                else:
                    # LIVE AI MODE
                    payload = await self._process_live_frame()

                if broadcast_callback:
                    await broadcast_callback(payload)

                # Maintain frame rate cadence (approx 20-30 fps)
                elapsed = time.time() - t0
                target_fps = 20.0
                sleep_time = max(0.01, (1.0 / target_fps) - elapsed)
                await asyncio.sleep(sleep_time)

        except asyncio.CancelledError:
            logger.info("Video processing task cancelled.")
        except Exception as e:
            logger.error(f"Error in video processor loop: {e}", exc_info=True)
        finally:
            if self._cap is not None:
                try:
                    self._cap.release()
                except Exception:
                    pass
            self.is_running = False

    def stop(self):
        """Stops the processing pipeline."""
        self.is_running = False
        if self._cap is not None:
            try:
                self._cap.release()
            except Exception:
                pass
        logger.info(f"VideoProcessor stopped for camera {self.camera_id}")

    def pause(self):
        self.is_paused = not self.is_paused

    async def _process_live_frame(self) -> Dict[str, Any]:
        """
        Executes full frame-by-frame inference pipeline:
        Frame -> PersonDetector -> ByteTrack -> PoseEstimator -> FallDetector -> CrowdDensity -> RiskEngine -> Telemetry.
        """
        uptime = int(time.time() - self.start_time)
        self.frame_count += 1

        # 1. Check if person model is loaded
        if not self.detector._is_loaded:
            # Check if weights appeared on disk
            loaded = self.detector.load_model()
            if not loaded:
                # Return unconfigured warning telemetry without crashing
                return {
                    "type": "telemetry",
                    "mode": "LIVE",
                    "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
                    "camera_id": self.camera_id,
                    "people_count": 0,
                    "active_tracks": 0,
                    "fall_count": 0,
                    "density": "NORMAL",
                    "status": "SAFE",
                    "zones": {
                        "A": {"people": 0, "density": "NORMAL", "status": "SAFE", "percentage": 0.0, "capacity": 30},
                        "B": {"people": 0, "density": "NORMAL", "status": "SAFE", "percentage": 0.0, "capacity": 25},
                        "C": {"people": 0, "density": "NORMAL", "status": "SAFE", "percentage": 0.0, "capacity": 20},
                        "D": {"people": 0, "density": "NORMAL", "status": "SAFE", "percentage": 0.0, "capacity": 15},
                    },
                    "falls": [],
                    "detections": [],
                    "detected_people": [],
                    "models_configured": False,
                    "notice": "AI models are not configured. Add .pt files to backend/models/.",
                    "fps": 0.0,
                    "frame_number": self.frame_count,
                    "system_uptime_seconds": uptime
                }

        # 2. Acquire frame from video capture stream or empty frame
        h, w = 720, 1280
        frame = None

        if self._cap is not None and self._cap.isOpened():
            ret, captured_frame = self._cap.read()
            if ret and captured_frame is not None:
                frame = captured_frame
                h, w = frame.shape[:2]
            else:
                # Loop video to beginning for continuous streaming
                self._cap.set(1, 0)  # cv2.CAP_PROP_POS_FRAMES = 1
                ret, captured_frame = self._cap.read()
                if ret and captured_frame is not None:
                    frame = captured_frame
                    h, w = frame.shape[:2]

        if frame is None:
            # Blank background if no physical camera source
            frame = np.zeros((h, w, 3), dtype=np.uint8)

        # 3. Person Detection
        raw_detections = self.detector.detect(frame, is_demo_fallback=False)

        # 4. Multi-Person Tracking (ByteTrack)
        tracked_persons = self.tracker.update(raw_detections)

        # 5. Pose Estimation
        pose_results = self.pose_estimator.estimate_pose(frame, tracked_persons, is_demo_fallback=False)

        # 6. Fall Detection & Zone Density Mapping
        detected_people_list = []
        fall_events_list = []

        for idx, person in enumerate(tracked_persons):
            pid = person["track_id"]
            bbox = person["bbox"]
            kpts = pose_results[idx]["keypoints"] if idx < len(pose_results) else None

            # Fall Analysis (Custom model or Temporal Heuristic)
            fall_res = self.fall_detector.analyze_person(pid, bbox, kpts, frame=frame)
            zone_id = self.density_engine.assign_zone(bbox, w, h)

            is_fallen = fall_res["is_fallen"]
            is_possible = fall_res.get("is_possible_fall", False)

            if is_fallen:
                status_str = "Fallen"
                fall_events_list.append({
                    "person_id": pid,
                    "zone": zone_id,
                    "confidence": fall_res["fall_confidence"],
                    "duration_frames": fall_res["duration_frames"],
                    "camera_id": self.camera_id
                })
            elif is_possible:
                status_str = "Possible Fall"
            else:
                status_str = person.get("status", "Standing")

            detected_people_list.append({
                "person_id": pid,
                "bbox": bbox,
                "confidence": round(person["confidence"], 2),
                "zone": zone_id,
                "status": status_str,
                "state": status_str.lower(),
                "is_fallen": is_fallen,
                "is_possible_fall": is_possible,
                "fall_confidence": fall_res["fall_confidence"],
                "fall_duration_frames": fall_res["duration_frames"],
                "keypoints": kpts or [],
                "dwell_time_seconds": person["dwell_time"],
                "entry_time": time.strftime("%H:%M:%S", time.localtime(self.start_time))
            })

        # 7. Crowd Density Calculation
        zones_data, overall_density = self.density_engine.calculate_density(
            detected_people_list, w, h
        )

        # 8. Threat Risk Assessment
        risk_status = self.risk_engine.evaluate_risk(fall_events_list, zones_data, camera_online=True)

        return {
            "type": "telemetry",
            "mode": "LIVE_AI",
            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
            "camera_id": self.camera_id,
            "people_count": len(detected_people_list),
            "active_tracks": len(tracked_persons),
            "fall_count": len(fall_events_list),
            "density": overall_density,
            "status": risk_status,
            "zones": zones_data,
            "falls": fall_events_list,
            "detections": detected_people_list,
            "detected_people": detected_people_list,
            "models_configured": True,
            "notice": None,
            "fps": 24.0,
            "frame_number": self.frame_count,
            "system_uptime_seconds": uptime
        }
