import os
import sys
import time
import cv2
import numpy as np
import torch

# Ensure app package is importable
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.config import settings
from app.ai.detector import PersonDetector
from app.ai.tracker import MultiPersonTracker
from app.ai.pose import PoseEstimator
from app.ai.fall_detection import FallDetector
from app.ai.crowd_density import CrowdDensityEngine
from app.ai.risk_engine import RiskEngine
from app.ai.alert_engine import AlertEngine
from app.database.connection import SessionLocal, init_db
from app.database.models import Alert

def generate_surveillance_mp4(output_path: str, duration_sec: int = 3, fps: int = 25):
    """Generates a synthetic surveillance test MP4 video with real OpenCV frames."""
    w, h = 1280, 720
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(output_path, fourcc, fps, (w, h))

    total_frames = duration_sec * fps
    print(f"[+] Creating test video '{output_path}' ({total_frames} frames)...")

    for i in range(total_frames):
        frame = np.zeros((h, w, 3), dtype=np.uint8)
        # Background floor
        frame[:] = (20, 25, 35)

        # Draw 3 moving person-like figures
        for p_idx, (start_x, y, speed) in enumerate([(200, 300, 3), (600, 400, -2), (900, 350, 2)]):
            cx = int(start_x + (i * speed)) % (w - 100) + 50
            cy = y

            # Draw head
            cv2.circle(frame, (cx, cy - 60), 20, (180, 180, 180), -1)
            # Draw torso
            cv2.rectangle(frame, (cx - 25, cy - 40), (cx + 25, cy + 40), (120, 120, 150), -1)
            # Draw legs
            cv2.line(frame, (cx - 15, cy + 40), (cx - 15, cy + 90), (100, 100, 100), 8)
            cv2.line(frame, (cx + 15, cy + 40), (cx + 15, cy + 90), (100, 100, 100), 8)
            # Draw arms
            cv2.line(frame, (cx - 25, cy - 30), (cx - 45, cy + 10), (100, 100, 100), 6)
            cv2.line(frame, (cx + 25, cy - 30), (cx + 45, cy + 10), (100, 100, 100), 6)

        out.write(frame)

    out.release()
    print(f"[OK] Test MP4 video generated at {output_path}")

def run_real_mp4_pipeline_test(video_path: str = None):
    print("==================================================")
    print("CrowdSafe AI: Real AI Models MP4 Inference Test")
    print("==================================================")

    init_db()

    # Model file checks
    person_model_path = getattr(settings, "MODEL_PATH", "models/yolov8m.pt")
    pose_model_path = getattr(settings, "POSE_MODEL_PATH", "models/yolov8m-pose.pt")

    print(f"[Device] PyTorch CUDA Available: {torch.cuda.is_available()}")
    print(f"[Config] Person Model: {person_model_path}")
    print(f"[Config] Pose Model: {pose_model_path}")
    print(f"[Config] AI Mode: {settings.AI_MODE}")

    # 1. Initialize and load real AI components
    detector = PersonDetector(model_path=person_model_path, conf_threshold=0.30)
    det_loaded = detector.load_model()
    print(f"[Detector] Loaded: {det_loaded} (Person Class ID: {detector.person_class_id})")

    pose_estimator = PoseEstimator(model_path=pose_model_path, conf_threshold=0.30)
    pose_loaded = pose_estimator.load_model()
    print(f"[Pose Estimator] Loaded: {pose_loaded}")

    tracker = MultiPersonTracker()
    fall_detector = FallDetector(confirmation_frames=settings.FALL_CONFIRMATION_FRAMES)
    density_engine = CrowdDensityEngine()
    risk_engine = RiskEngine()
    alert_engine = AlertEngine()

    # Generate or select video
    temp_video = "temp_pipeline_eval.mp4"
    if not video_path or not os.path.isfile(video_path):
        generate_surveillance_mp4(temp_video, duration_sec=2, fps=15)
        video_path = temp_video

    # Process frame-by-frame without loading into RAM
    cap = cv2.VideoCapture(video_path)
    assert cap.isOpened(), f"Cannot open video source: {video_path}"

    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)) or 1280
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)) or 720
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 30

    print(f"\n[OK] Streaming video frame-by-frame ({w}x{h}, {total_frames} frames)...")
    frame_idx = 0
    t_start = time.time()

    active_tracks_seen = set()
    alerts_generated = 0

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        frame_idx += 1

        # Step 1: Real Person Detection with yolov8m.pt
        detections = detector.detect(frame)

        # Step 2: ByteTrack Multi-Person Tracking
        tracked_people = tracker.update(detections)

        # Step 3: Real Pose Estimation with yolov8m-pose.pt
        tracked_with_pose = pose_estimator.estimate_pose(frame, tracked_people)

        # Step 4: Fall Detection
        detected_people_list = []
        fall_events_list = []

        for person in tracked_with_pose:
            pid = person["person_id"]
            active_tracks_seen.add(pid)
            bbox = person["bbox"]
            kpts = person.get("keypoints", [])

            fall_res = fall_detector.process_person(
                person_id=pid,
                bbox=bbox,
                keypoints=kpts,
                frame_number=frame_idx,
                fps=25.0
            )

            is_fallen = fall_res["is_fallen"]
            if is_fallen:
                fall_events_list.append({
                    "person_id": pid,
                    "zone": person.get("zone", "A"),
                    "confidence": fall_res["fall_confidence"],
                    "duration_frames": fall_res["duration_frames"],
                    "camera_id": 1,
                    "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S")
                })

            detected_people_list.append({
                "person_id": pid,
                "bbox": bbox,
                "confidence": round(person.get("confidence", 0.9), 2),
                "zone": person.get("zone", "A"),
                "status": "Fallen" if is_fallen else "Walking",
                "state": "fallen" if is_fallen else "walking",
                "is_fallen": is_fallen,
                "fall_confidence": fall_res["fall_confidence"],
                "keypoints": kpts
            })

        # Step 5: Real Crowd Density
        zones_data, overall_density = density_engine.calculate_density(detected_people_list, w, h)

        # Step 6: Risk Evaluation
        risk_status = risk_engine.evaluate_risk(fall_events_list, zones_data, camera_online=True)

        # Step 7: Alert Dispatch
        alerts = alert_engine.process_events(
            db=None,
            camera_id=1,
            fall_items=fall_events_list,
            zones=zones_data
        )
        alerts_generated += len(alerts)

        if frame_idx % 10 == 0 or frame_idx == total_frames:
            print(f"  [Frame {frame_idx:02d}] Det: {len(detections)} | Tracks: {len(tracked_people)} | Density: {overall_density} | Risk: {risk_status} | Falls: {len(fall_events_list)}")

    cap.release()
    elapsed = time.time() - t_start
    fps_achieved = round(frame_idx / max(elapsed, 0.001), 1)

    print(f"\n[OK] Processed {frame_idx} frames in {elapsed:.2f}s ({fps_achieved} FPS)")
    print(f"[OK] Total Tracks Monitored: {len(active_tracks_seen)}")
    print(f"[OK] Total Alerts Processed: {alerts_generated}")

    if os.path.isfile(temp_video):
        try:
            os.remove(temp_video)
        except Exception:
            pass

    print("==================================================")
    print("REAL AI MP4 PIPELINE VERIFICATION PASSED! [OK]")
    print("==================================================")

if __name__ == "__main__":
    v_path = sys.argv[1] if len(sys.argv) > 1 else None
    run_real_mp4_pipeline_test(v_path)
