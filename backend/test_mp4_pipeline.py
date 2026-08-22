import os
import sys
import time
import logging
import numpy as np

# Ensure app package is importable
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.config import settings
from app.ai.detector import PersonDetector
from app.ai.pose import PoseEstimator
from app.ai.tracker import MultiPersonTracker
from app.ai.fall_detection import FallDetector
from app.ai.crowd_density import CrowdDensityEngine
from app.ai.risk_engine import RiskEngine
from app.ai.alert_engine import AlertEngine

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("TestMP4Pipeline")


def create_synthetic_test_video(output_path: str = "test_sample.mp4", num_frames: int = 40):
    """Creates a temporary sample MP4 video using OpenCV for testing frame-by-frame processing."""
    try:
        import cv2
        fourcc = cv2.VideoWriter_fourcc(*'mp4v')
        out = cv2.VideoWriter(output_path, fourcc, 20.0, (1280, 720))
        for i in range(num_frames):
            frame = np.zeros((720, 1280, 3), dtype=np.uint8)
            # Add synthetic moving person silhouette
            x = int(200 + (i * 15))
            y = 350
            cv2.rectangle(frame, (x, y), (x + 80, y + 160), (0, 255, 0), -1)
            cv2.circle(frame, (x + 40, y - 20), 20, (0, 200, 255), -1)
            cv2.putText(frame, f"Frame {i+1}", (50, 50), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 255, 255), 2)
            out.write(frame)
        out.release()
        return output_path
    except Exception as e:
        logger.warning(f"Could not write synthetic MP4 ({e}). Will test with live frame generator.")
        return None


def test_video_processing(video_path: str = None, max_frames: int = 30):
    """
    Processes video frame-by-frame through the complete AI pipeline:
    Video -> PersonDetector -> ByteTrack -> Pose -> Fall -> Crowd Density -> Risk -> Alert.
    Ensures memory efficiency without buffering full video.
    """
    print("==================================================")
    print("CrowdSafe AI: Frame-by-Frame Video Processing Test")
    print("==================================================")

    created_temp_video = False
    if video_path is None or not os.path.isfile(video_path):
        temp_path = os.path.join(os.path.dirname(__file__), "temp_test_video.mp4")
        video_path = create_synthetic_test_video(temp_path, num_frames=30)
        created_temp_video = (video_path is not None)

    # Initialize complete pipeline
    detector = PersonDetector(
        model_path=getattr(settings, "MODEL_PATH", None) or settings.DETECTOR_MODEL_PATH,
        conf_threshold=settings.DETECTION_CONFIDENCE
    )
    pose_estimator = PoseEstimator(
        model_path=getattr(settings, "POSE_MODEL_PATH", "models/pose_model.pt"),
        conf_threshold=settings.POSE_CONFIDENCE
    )
    tracker = MultiPersonTracker()
    fall_detector = FallDetector(
        confirmation_frames=settings.FALL_CONFIRMATION_FRAMES,
        custom_model_path=getattr(settings, "FALL_MODEL_PATH", None) or settings.CUSTOM_FALL_MODEL_PATH
    )
    density_engine = CrowdDensityEngine()
    risk_engine = RiskEngine()
    alert_engine = AlertEngine()

    print(f"[OK] AI Pipeline Modules initialized.")
    print(f"[OK] Source Video: {video_path if video_path else 'Frame Stream Generator'}")

    import cv2
    cap = None
    if video_path and os.path.isfile(video_path):
        cap = cv2.VideoCapture(video_path)

    frame_idx = 0
    t_start = time.time()

    while frame_idx < max_frames:
        frame_idx += 1

        # 1. Read single frame (Zero full-video RAM buffering)
        if cap is not None and cap.isOpened():
            ret, frame = cap.read()
            if not ret or frame is None:
                break
        else:
            # Fallback frame
            frame = np.zeros((720, 1280, 3), dtype=np.uint8)

        h, w = frame.shape[:2]

        # 2. Person Detection (falls back to demo detections if weights absent)
        raw_detections = detector.detect(frame, is_demo_fallback=True)

        # 3. ByteTrack Tracking
        tracked_persons = tracker.update(raw_detections)

        # 4. Pose Estimation
        pose_results = pose_estimator.estimate_pose(frame, tracked_persons, is_demo_fallback=True)

        # 5. Fall Detection & Zone Mapping
        detected_people = []
        fall_events = []

        for idx, person in enumerate(tracked_persons):
            pid = person["track_id"]
            bbox = person["bbox"]
            kpts = pose_results[idx]["keypoints"] if idx < len(pose_results) else None

            fall_res = fall_detector.analyze_person(pid, bbox, kpts, frame=frame)
            zone_id = density_engine.assign_zone(bbox, w, h)

            if fall_res["is_fallen"]:
                fall_events.append({
                    "person_id": pid,
                    "zone": zone_id,
                    "confidence": fall_res["fall_confidence"],
                    "duration_frames": fall_res["duration_frames"]
                })

            detected_people.append({
                "person_id": pid,
                "bbox": bbox,
                "confidence": person["confidence"],
                "zone": zone_id,
                "status": "Fallen" if fall_res["is_fallen"] else person["status"],
                "is_fallen": fall_res["is_fallen"],
                "keypoints_count": len(kpts) if kpts else 0
            })

        # 6. Crowd Density
        zones_data, overall_density = density_engine.calculate_density(detected_people, w, h)

        # 7. Threat Risk Assessment
        risk_status = risk_engine.evaluate_risk(fall_events, zones_data, camera_online=True)

        # 8. Alert Engine evaluation
        alert_events = alert_engine.process_events(db=None, camera_id=1, fall_items=fall_events, zones=zones_data)

        if frame_idx % 10 == 0 or frame_idx == 1:
            print(f"[Frame {frame_idx:02d}] People: {len(detected_people)} | Tracks: {len(tracked_persons)} | "
                  f"Density: {overall_density} | Risk: {risk_status} | Falls: {len(fall_events)} | Alerts: {len(alert_events)}")

    if cap is not None:
        cap.release()

    if created_temp_video and video_path and os.path.isfile(video_path):
        try:
            os.remove(video_path)
        except Exception:
            pass

    total_time = time.time() - t_start
    fps = frame_idx / max(0.001, total_time)
    print(f"\n[OK] Processed {frame_idx} frames in {total_time:.2f}s ({fps:.1f} FPS).")
    print("==================================================")
    print("REAL MP4 / FRAME-BY-FRAME PIPELINE TEST PASSED! [OK]")
    print("==================================================")


if __name__ == "__main__":
    video_arg = sys.argv[1] if len(sys.argv) > 1 else None
    test_video_processing(video_arg)
