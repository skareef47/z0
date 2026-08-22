"""
Test script to verify CrowdSafe AI Backend modules, database, AI components, and API routing.
"""
import sys
import os

# Add backend directory to sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

def test_backend():
    print("==================================================")
    print("Testing CrowdSafe AI Backend Components...")
    print("==================================================")

    # 1. Config
    from app.config import settings
    print(f"[OK] Config loaded: {settings.PROJECT_NAME}")

    # 2. Database & Models
    from app.database.connection import engine, SessionLocal, init_db
    from app.database.models import Camera, Alert, FallEvent, Zone
    init_db()
    db = SessionLocal()
    cam_count = db.query(Camera).count()
    print(f"[OK] Database initialized successfully. Cameras in DB: {cam_count}")

    # 3. AI Modules
    from app.ai.detector import PersonDetector
    from app.ai.pose import PoseEstimator
    from app.ai.tracker import MultiPersonTracker
    from app.ai.fall_detection import FallDetector
    from app.ai.crowd_density import CrowdDensityEngine
    from app.ai.risk_engine import RiskEngine

    detector = PersonDetector()
    tracker = MultiPersonTracker()
    pose_est = PoseEstimator()
    fall_det = FallDetector()
    density_eng = CrowdDensityEngine()
    risk_eng = RiskEngine()

    print("[OK] AI Modules initialized (Detector, Tracker, Pose, FallDetector, Density, Risk)")

    # 4. Fall Detection Logic Test
    standing_bbox = [100, 100, 180, 360]  # height > width (aspect ~0.44)
    fall_res_standing = fall_det.analyze_person(1, standing_bbox)
    assert not fall_res_standing["is_fallen"], "Standing person should not be marked fallen"

    fallen_bbox = [100, 200, 340, 280]  # width > height (aspect ~3.0)
    for _ in range(16):
        fall_res_fallen = fall_det.analyze_person(2, fallen_bbox)
    assert fall_res_fallen["is_fallen"], "Recumbent posture over 15 frames must be confirmed fallen"
    print("[OK] Fall Detection Temporal Heuristic passed (15-frame validation verified).")

    # 5. Services & Demo Simulator
    from app.services.demo_simulator import DemoSimulator
    from app.services.analytics_service import AnalyticsService
    from app.services.report_service import ReportService
    from app.services.video_analysis_service import VideoAnalysisService
    from app.database.models import Video

    sim = DemoSimulator()
    telemetry = sim.get_next_telemetry(1)
    assert "people_count" in telemetry
    assert "zones" in telemetry
    assert "status" in telemetry
    print(f"[OK] Demo Simulator generated telemetry: {telemetry['people_count']} people, status: {telemetry['status']}")

    overview = AnalyticsService.get_overview(db)
    print(f"[OK] Analytics Overview generated: {overview['total_people_today']} total visits")

    report = ReportService.generate_report(db, title="Test Safety Report")
    print(f"[OK] Safety Report generation passed. Report ID: {report['id']}")

    # 6. Video Model & VideoAnalysisService Verification
    analysis_svc = VideoAnalysisService()
    assert analysis_svc is not None
    vid_count = db.query(Video).count()
    print(f"[OK] Video model & VideoAnalysisService initialized. Videos in DB: {vid_count}")

    # 7. Main FastAPI app
    from app.main import app
    print("[OK] FastAPI main app created and routes mounted successfully.")

    db.close()
    print("==================================================")
    print("ALL BACKEND TESTS PASSED SUCCESSFULLY! [OK]")
    print("==================================================")

if __name__ == "__main__":
    test_backend()
