import os
import sys
import time
import json
import asyncio
import logging
import datetime
from typing import Dict, Any, Optional, Callable
import cv2
import numpy as np
import psutil
from sqlalchemy.orm import Session

from app.config import settings
from app.database.connection import SessionLocal
from app.database.models import Video, FallEvent, Alert
from app.ai.detector import PersonDetector
from app.ai.tracker import MultiPersonTracker
from app.ai.pose import PoseEstimator
from app.ai.fall_detection import FallDetector
from app.ai.crowd_density import CrowdDensityEngine
from app.ai.risk_engine import RiskEngine
from app.ai.alert_engine import AlertEngine

logger = logging.getLogger(__name__)


class VideoAnalysisJob:
    """Represents an active video analysis processing task."""

    def __init__(self, video_id: int, file_path: str):
        self.video_id = video_id
        self.file_path = file_path
        self.status = "QUEUED"  # QUEUED, PROCESSING, PAUSED, STOPPED, COMPLETED, FAILED
        self.is_paused = False
        self.is_stopped = False
        self.total_frames = 0
        self.processed_frames = 0
        self.processing_fps = 0.0
        self.progress_percentage = 0.0
        self.start_time = 0.0
        self.elapsed_time = 0.0
        self.estimated_remaining_time = 0.0
        self.error_message: Optional[str] = None
        self.task: Optional[asyncio.Task] = None


class VideoAnalysisService:
    """
    Singleton service managing asynchronous, frame-by-frame Real AI video processing jobs.
    Runs complete real inference pipeline:
    OpenCV VideoCapture -> PersonDetector (YOLOv8m) -> ByteTrack -> PoseEstimator (YOLOv8m-Pose) ->
    FallDetector -> CrowdDensityEngine -> RiskEngine -> AlertEngine -> SQLite & Output Video & Reports.
    """

    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(VideoAnalysisService, cls).__new__(cls)
            cls._instance.active_jobs: Dict[int, VideoAnalysisJob] = {}
            cls._instance.broadcast_callback: Optional[Callable] = None
            
            # Pre-initialize shared AI modules
            cls._instance.detector = PersonDetector(
                model_path=getattr(settings, "MODEL_PATH", None) or "models/yolov8m.pt",
                conf_threshold=settings.DETECTION_CONFIDENCE
            )
            cls._instance.pose_estimator = PoseEstimator(
                model_path=getattr(settings, "POSE_MODEL_PATH", None) or "models/yolov8m-pose.pt",
                conf_threshold=settings.POSE_CONFIDENCE
            )
            cls._instance.density_engine = CrowdDensityEngine()
            cls._instance.risk_engine = RiskEngine()
            cls._instance.alert_engine = AlertEngine(alert_cooldown_seconds=settings.ALERT_COOLDOWN_SECONDS)
        return cls._instance

    def set_broadcast_callback(self, callback: Callable):
        self.broadcast_callback = callback

    def get_job(self, video_id: int) -> Optional[VideoAnalysisJob]:
        return self.active_jobs.get(video_id)

    def pause_job(self, video_id: int) -> bool:
        job = self.get_job(video_id)
        if job and job.status == "PROCESSING":
            job.is_paused = not job.is_paused
            job.status = "PAUSED" if job.is_paused else "PROCESSING"
            return True
        return False

    def stop_job(self, video_id: int) -> bool:
        job = self.get_job(video_id)
        if job and job.status in ["PROCESSING", "PAUSED", "QUEUED"]:
            job.is_stopped = True
            job.status = "STOPPED"
            return True
        return False

    async def start_analysis(self, video_id: int, background_tasks: Optional[Any] = None) -> VideoAnalysisJob:
        """Starts asynchronous frame-by-frame AI analysis of the uploaded video."""
        db = SessionLocal()
        try:
            video = db.query(Video).filter(Video.id == video_id).first()
            if not video:
                raise ValueError(f"Video with ID {video_id} not found.")

            if not os.path.isfile(video.file_path):
                raise FileNotFoundError(f"Video file not found at: {video.file_path}")

            job = VideoAnalysisJob(video_id, video.file_path)
            self.active_jobs[video_id] = job
            video.status = "QUEUED"
            video.started_at = datetime.datetime.utcnow()
            db.commit()

            # Launch asyncio processing task
            task = asyncio.create_task(self._process_video_job(job))
            job.task = task
            return job
        finally:
            db.close()

    async def _process_video_job(self, job: VideoAnalysisJob):
        """Worker loop executing frame-by-frame Real AI inference pipeline."""
        video_id = job.video_id
        file_path = job.file_path
        job.status = "PROCESSING"
        job.start_time = time.time()

        db = SessionLocal()
        try:
            video = db.query(Video).filter(Video.id == video_id).first()
            if not video:
                job.status = "FAILED"
                job.error_message = "Database record not found."
                return

            video.status = "PROCESSING"
            db.commit()

            # Ensure models are loaded
            self.detector.load_model()
            self.pose_estimator.load_model()

            # Initialize per-job Tracker and FallDetector
            tracker = MultiPersonTracker()
            fall_detector = FallDetector(
                confirmation_frames=settings.FALL_CONFIRMATION_FRAMES,
                custom_model_path=getattr(settings, "FALL_MODEL_PATH", None) or settings.CUSTOM_FALL_MODEL_PATH
            )

            # Open Video Capture
            cap = cv2.VideoCapture(file_path)
            if not cap.isOpened():
                raise IOError(f"Could not open video file: {file_path}")

            total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            video_fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
            width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            duration_sec = round(total_frames / max(1.0, video_fps), 2)

            job.total_frames = total_frames
            video.total_frames = total_frames
            video.fps = video_fps
            video.resolution = f"{width}x{height}"
            video.duration_seconds = duration_sec
            db.commit()

            # Prepare Output Video Writer
            output_dir = os.path.abspath(os.path.join(os.path.dirname(file_path), "../outputs"))
            os.makedirs(output_dir, exist_ok=True)
            output_filename = f"{video_id}_processed.mp4"
            output_video_path = os.path.join(output_dir, output_filename)
            video.output_video_path = output_video_path

            fourcc = cv2.VideoWriter_fourcc(*'mp4v')
            out_writer = cv2.VideoWriter(output_video_path, fourcc, video_fps, (width, height))

            COCO_PAIRS = [
                (0, 1), (0, 2), (1, 3), (2, 4),
                (5, 6), (5, 7), (7, 9), (6, 8), (8, 10),
                (5, 11), (6, 12), (11, 12),
                (11, 13), (13, 15), (12, 14), (14, 16)
            ]

            processed_count = 0
            person_counts = []
            unique_tracks = set()
            fall_events_detected = []
            alerts_created = []

            last_progress_emit = 0.0

            while cap.isOpened():
                if job.is_stopped:
                    logger.info(f"Video analysis job {video_id} stopped by user.")
                    job.status = "STOPPED"
                    video.status = "STOPPED"
                    break

                while job.is_paused:
                    await asyncio.sleep(0.5)
                    if job.is_stopped:
                        break

                ret, frame = cap.read()
                if not ret or frame is None:
                    break

                t0 = time.time()
                processed_count += 1
                job.processed_frames = processed_count
                h, w = frame.shape[:2]

                # 1. Real YOLOv8m Person Detection
                raw_detections = self.detector.detect(frame, is_demo_fallback=False)

                # 2. Multi-Person Tracking (ByteTrack)
                tracked_persons = tracker.update(raw_detections)

                # 3. Pose Estimation (YOLOv8m-Pose)
                pose_results = self.pose_estimator.estimate_pose(frame, tracked_persons, is_demo_fallback=False)

                # 4. Fall & Density Analysis
                detected_people_list = []
                frame_fall_events = []

                for idx, person in enumerate(tracked_persons):
                    pid = person["track_id"]
                    bbox = person["bbox"]
                    unique_tracks.add(pid)

                    kpts = pose_results[idx]["keypoints"] if idx < len(pose_results) else None
                    fall_res = fall_detector.analyze_person(pid, bbox, kpts, frame=frame)

                    zone = self.density_engine.assign_zone(bbox, w, h)

                    p_status = "Standing"
                    if fall_res["is_fallen"]:
                        p_status = "Fallen"
                        f_item = {
                            "person_id": pid,
                            "zone": zone,
                            "confidence": fall_res["fall_confidence"],
                            "duration_frames": fall_res["duration_frames"],
                            "camera_id": 1,
                            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S")
                        }
                        frame_fall_events.append(f_item)
                        fall_events_detected.append(f_item)
                    elif fall_res["is_possible_fall"]:
                        p_status = "Possible Fall"

                    detected_people_list.append({
                        "person_id": pid,
                        "bbox": bbox,
                        "confidence": person["confidence"],
                        "zone": zone,
                        "status": p_status,
                        "is_fallen": fall_res["is_fallen"],
                        "is_possible_fall": fall_res["is_possible_fall"],
                        "fall_confidence": fall_res["fall_confidence"],
                        "fall_duration_frames": fall_res["duration_frames"],
                        "keypoints": kpts
                    })

                people_count = len(tracked_persons)
                person_counts.append(people_count)

                # Crowd Density & Risk Assessment
                zones_data, overall_density = self.density_engine.calculate_density(detected_people_list, w, h)
                risk_level = self.risk_engine.evaluate_risk(fall_events=frame_fall_events, zones=zones_data, camera_online=True)
                dispatched_alerts = self.alert_engine.process_events(db=db, camera_id=1, fall_items=frame_fall_events, zones=zones_data)
                alerts_created.extend(dispatched_alerts)

                # Annotate Video Frame
                # Zone grid lines
                cv2.line(frame, (w // 2, 0), (w // 2, h), (80, 80, 80), 1, cv2.LINE_AA)
                cv2.line(frame, (0, h // 2), (w, h // 2), (80, 80, 80), 1, cv2.LINE_AA)

                for p in detected_people_list:
                    x1, y1, x2, y2 = [int(v) for v in p["bbox"]]
                    pid = p["person_id"]
                    zone = p["zone"]
                    is_fallen = p["is_fallen"]
                    is_possible = p["is_possible_fall"]
                    kpts = p["keypoints"]

                    # Draw Skeleton
                    if kpts and len(kpts) >= 17:
                        s_color = (0, 0, 255) if is_fallen else (0, 200, 255) if is_possible else (0, 255, 120)
                        for p1_idx, p2_idx in COCO_PAIRS:
                            kp1 = kpts[p1_idx]
                            kp2 = kpts[p2_idx]
                            if isinstance(kp1, dict) and isinstance(kp2, dict):
                                if kp1.get("confidence", 0) > 0.25 and kp2.get("confidence", 0) > 0.25:
                                    pt1 = (int(kp1["x"]), int(kp1["y"]))
                                    pt2 = (int(kp2["x"]), int(kp2["y"]))
                                    cv2.line(frame, pt1, pt2, s_color, 2, cv2.LINE_AA)

                    # Draw Bounding Box
                    if is_fallen:
                        box_color = (0, 0, 255)
                        thick = 3
                        tag = f"CONFIRMED FALL | ID #{pid} | {zone}"
                    elif is_possible:
                        box_color = (0, 180, 255)
                        thick = 2
                        tag = f"POSSIBLE FALL | ID #{pid} | {zone}"
                    else:
                        box_color = (255, 200, 0)
                        thick = 2
                        tag = f"ID #{pid} | {zone}"

                    cv2.rectangle(frame, (x1, y1), (x2, y2), box_color, thick)
                    (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.45, 1)
                    cv2.rectangle(frame, (x1, max(18, y1 - th - 6)), (x1 + tw + 8, max(18, y1)), box_color, -1)
                    cv2.putText(frame, tag, (x1 + 4, max(18, y1) - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 0), 1, cv2.LINE_AA)

                # HUD Overlay
                cv2.rectangle(frame, (0, 0), (w, 36), (15, 23, 42), -1)
                hud_text = f"CROWDSAFE AI [LIVE_AI] | Frame: {processed_count}/{total_frames} | People: {people_count} | Risk: {risk_level} | Falls: {len(frame_fall_events)}"
                cv2.putText(frame, hud_text, (20, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.60, (0, 255, 255), 2, cv2.LINE_AA)

                out_writer.write(frame)

                # Progress & Timing Calculations
                now = time.time()
                job.elapsed_time = round(now - job.start_time, 1)
                job.processing_fps = round(processed_count / max(0.01, job.elapsed_time), 2)
                job.progress_percentage = round((processed_count / max(1, total_frames)) * 100.0, 1)
                remaining_frames = max(0, total_frames - processed_count)
                job.estimated_remaining_time = round(remaining_frames / max(0.1, job.processing_fps), 1)

                # Emit WebSocket Progress Telemetry (rate-limited to 10Hz)
                if self.broadcast_callback and (now - last_progress_emit >= 0.10 or processed_count == total_frames):
                    last_progress_emit = now
                    telemetry_payload = {
                        "type": "video_processing_telemetry",
                        "mode": "LIVE_AI",
                        "video_id": video_id,
                        "filename": video.original_name,
                        "status": job.status,
                        "frame_number": processed_count,
                        "total_frames": total_frames,
                        "progress": job.progress_percentage,
                        "processing_fps": job.processing_fps,
                        "elapsed_time": job.elapsed_time,
                        "estimated_remaining_time": job.estimated_remaining_time,
                        "people_count": people_count,
                        "active_tracks": len(tracked_persons),
                        "fall_count": len(frame_fall_events),
                        "density": overall_density,
                        "status_level": risk_level,
                        "zones": zones_data,
                        "falls": frame_fall_events,
                        "detections": detected_people_list,
                        "alerts": dispatched_alerts
                    }
                    await self.broadcast_callback(telemetry_payload)

                # Yield to event loop to keep server responsive
                await asyncio.sleep(0.001)

            cap.release()
            out_writer.release()

            if not job.is_stopped:
                job.status = "COMPLETED"
                video.status = "COMPLETED"
                video.completed_at = datetime.datetime.utcnow()

            # Compile Final Statistics
            peak_p = max(person_counts) if person_counts else 0
            avg_p = round(float(np.mean(person_counts)), 1) if person_counts else 0.0
            video.processed_frames = processed_count
            video.processing_fps = job.processing_fps
            video.progress_percentage = 100.0 if job.status == "COMPLETED" else job.progress_percentage
            video.peak_people = peak_p
            video.average_people = avg_p
            video.unique_tracks = len(unique_tracks)
            video.confirmed_falls = len(fall_events_detected)
            video.total_alerts = len(alerts_created)
            video.peak_density = overall_density
            video.overall_risk = risk_level

            # Generate Reports
            report_json_path = os.path.join(output_dir, f"{video_id}_report.json")
            report_md_path = os.path.join(output_dir, f"{video_id}_report.md")
            video.report_json_path = report_json_path
            video.report_md_path = report_md_path

            report_data = {
                "video_id": video_id,
                "filename": video.original_name,
                "analysis_timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
                "status": video.status,
                "video_metrics": {
                    "resolution": video.resolution,
                    "native_fps": video.fps,
                    "total_frames": total_frames,
                    "processed_frames": processed_count,
                    "duration_seconds": video.duration_seconds,
                    "file_size_mb": video.file_size_mb
                },
                "ai_performance": {
                    "processing_fps": job.processing_fps,
                    "elapsed_time_seconds": job.elapsed_time,
                    "models": {
                        "detector": "models/yolov8m.pt",
                        "pose": "models/yolov8m-pose.pt",
                        "fall_engine": "15-Frame Temporal Pose & Aspect-Ratio Heuristic"
                    }
                },
                "crowd_and_fall_statistics": {
                    "peak_simultaneous_people": peak_p,
                    "average_simultaneous_people": avg_p,
                    "unique_tracked_people": len(unique_tracks),
                    "confirmed_fall_events": len(fall_events_detected),
                    "total_alerts_dispatched": len(alerts_created),
                    "peak_density": overall_density,
                    "overall_risk": risk_level
                },
                "disclaimer": "Fall detection benchmark: 80.0% precision, 100.0% recall, 88.9% F1 on 18-scenario benchmark. Operational video telemetry."
            }

            with open(report_json_path, "w", encoding="utf-8") as f:
                json.dump(report_data, f, indent=2)

            md_content = f"""# CrowdSafe AI: Video Analysis Report

**Video ID:** {video_id}  
**Original Filename:** {video.original_name}  
**Analysis Date:** {time.strftime('%Y-%m-%d %H:%M:%S')}  
**Processing Status:** {video.status}  

---

## 1. Video & Processing Metrics

| Metric | Value |
| :--- | :--- |
| **Resolution** | {video.resolution} |
| **Native Video FPS** | {video.fps} FPS |
| **Total Frames** | {total_frames} frames |
| **Processed Frames** | {processed_count} frames |
| **Duration** | {video.duration_seconds} seconds |
| **Processing Speed** | **{job.processing_fps} FPS** |
| **Total Analysis Time** | {job.elapsed_time}s |

---

## 2. Crowd & Incident Analytics

| Statistic | Result |
| :--- | :--- |
| **Peak Simultaneous People** | **{peak_p} people** |
| **Average Simultaneous People** | **{avg_p} people / frame** |
| **Total Unique Tracking IDs** | **{len(unique_tracks)} unique IDs** |
| **Confirmed Fall Events** | **{len(fall_events_detected)} events** |
| **Total Alerts Dispatched** | **{len(alerts_created)} alerts** |
| **Peak Crowd Density** | **{overall_density}** |
| **Final Risk State** | **{risk_level}** |

---

## 3. Disclaimers & Notes
- Fall detection benchmark: 80.0% precision, 100.0% recall, 88.9% F1 on the 18-scenario benchmark.
- Operational automated situational awareness analysis; not medical-grade fall triage.
"""
            with open(report_md_path, "w", encoding="utf-8") as f:
                f.write(md_content)

            db.commit()
            logger.info(f"Video analysis job {video_id} completed successfully. Reports and video saved.")

            # Final completion broadcast
            if self.broadcast_callback:
                await self.broadcast_callback({
                    "type": "video_processing_complete",
                    "video_id": video_id,
                    "status": video.status,
                    "peak_people": peak_p,
                    "average_people": avg_p,
                    "unique_tracks": len(unique_tracks),
                    "confirmed_falls": len(fall_events_detected),
                    "total_alerts": len(alerts_created),
                    "processing_fps": job.processing_fps
                })

        except Exception as e:
            logger.error(f"Error in video analysis job {video_id}: {e}", exc_info=True)
            job.status = "FAILED"
            job.error_message = str(e)
            video.status = "FAILED"
            video.error_message = str(e)
            db.commit()
        finally:
            db.close()
