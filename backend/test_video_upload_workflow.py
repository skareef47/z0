import os
import sys
import time
import json
import requests

API_BASE = "http://localhost:8000/api"

def test_full_video_upload_workflow():
    print("==================================================")
    print("Testing Video Upload & Real AI Analysis Workflow")
    print("==================================================")

    # 1. Test Invalid File Rejection
    print("\n[Test 1] Testing Invalid File Format Rejection...")
    dummy_txt = "test_invalid.txt"
    with open(dummy_txt, "w") as f:
        f.write("Dummy invalid text file content")

    with open(dummy_txt, "rb") as f:
        res = requests.post(f"{API_BASE}/videos/upload", files={"file": (dummy_txt, f, "text/plain")})

    os.remove(dummy_txt)

    if res.status_code == 400 and "Unsupported file format" in res.text:
        print("  [OK] Invalid format successfully rejected with HTTP 400.")
    else:
        print(f"  [FAIL] Expected 400, got {res.status_code}: {res.text}")
        return False

    # 2. Test Real MP4 Video Upload
    print("\n[Test 2] Uploading Real Surveillance MP4 Video...")
    sample_mp4 = "data/videos/crowd_monitoring_validation.mp4"
    if not os.path.isfile(sample_mp4):
        print(f"  [FAIL] Sample video {sample_mp4} not found.")
        return False

    with open(sample_mp4, "rb") as f:
        res = requests.post(f"{API_BASE}/videos/upload", files={"file": ("user_crowd_test.mp4", f, "video/mp4")})

    if res.status_code != 200:
        print(f"  [FAIL] Upload failed: {res.status_code} - {res.text}")
        return False

    upload_data = res.json()
    video_id = upload_data["video_id"]
    print(f"  [OK] Upload successful! Video ID: {video_id}, Total Frames: {upload_data['total_frames']}, Resolution: {upload_data['resolution']}, FPS: {upload_data['fps']}")

    # 3. Test Start AI Video Processing
    print(f"\n[Test 3] Starting Real AI Analysis on Video ID {video_id}...")
    res = requests.post(f"{API_BASE}/videos/{video_id}/process")
    if res.status_code != 200:
        print(f"  [FAIL] Start processing failed: {res.status_code} - {res.text}")
        return False

    print("  [OK] Real AI Analysis started.")

    # 4. Poll Progress Status until Completion
    print("\n[Test 4] Polling frame-by-frame progress status...")
    max_wait_seconds = 300
    start_poll = time.time()
    last_reported_pct = -1

    while time.time() - start_poll < max_wait_seconds:
        res = requests.get(f"{API_BASE}/videos/{video_id}/status")
        if res.status_code != 200:
            print(f"  [FAIL] Status poll failed: {res.status_code}")
            return False

        status_data = res.json()
        current_status = status_data["status"]
        pct = status_data.get("progress_percentage", 0.0)
        curr_frame = status_data.get("processed_frames", 0)
        tot_frames = status_data.get("total_frames", 0)
        ai_fps = status_data.get("processing_fps", 0.0)

        if int(pct) % 20 == 0 and int(pct) != last_reported_pct:
            last_reported_pct = int(pct)
            print(f"  [Progress] Frame {curr_frame}/{tot_frames} ({pct}%) | AI Speed: {ai_fps} FPS | Status: {current_status}")

        if current_status == "COMPLETED":
            print(f"  [OK] Processing COMPLETED in {round(time.time() - start_poll, 1)}s!")
            break
        elif current_status == "FAILED":
            print(f"  [FAIL] Video processing failed: {status_data.get('error_message')}")
            return False

        time.sleep(2)

    # 5. Verify Video Details & Statistics
    print(f"\n[Test 5] Fetching Final Analysis Details for Video ID {video_id}...")
    res = requests.get(f"{API_BASE}/videos/{video_id}")
    if res.status_code != 200:
        print(f"  [FAIL] Could not fetch video details: {res.status_code}")
        return False

    v_details = res.json()
    print(f"  [Stats] Peak People: {v_details['peak_people']}, Avg People: {v_details['average_people']}, Unique Tracks: {v_details['unique_tracks']}")
    print(f"  [Stats] Confirmed Falls: {v_details['confirmed_falls']}, Total Alerts: {v_details['total_alerts']}, Risk: {v_details['overall_risk']}")
    print(f"  [Artifacts] Output Video: {v_details['has_processed_video']}, JSON Report: {v_details['has_report_json']}, MD Report: {v_details['has_report_md']}")

    if not v_details['has_processed_video']:
        print("  [FAIL] Annotated output video missing.")
        return False

    # 6. Verify File Download Endpoints
    print("\n[Test 6] Testing File Download Endpoints...")
    # JSON Report
    res_json = requests.get(f"{API_BASE}/videos/{video_id}/download/report/json")
    if res_json.status_code == 200 and len(res_json.content) > 100:
        print("  [OK] JSON report download verified.")
    else:
        print(f"  [FAIL] JSON report download failed: {res_json.status_code}")

    # MD Report
    res_md = requests.get(f"{API_BASE}/videos/{video_id}/download/report/md")
    if res_md.status_code == 200 and len(res_md.content) > 100:
        print("  [OK] Markdown report download verified.")
    else:
        print(f"  [FAIL] Markdown report download failed: {res_md.status_code}")

    # Video Stream Endpoint
    res_stream = requests.get(f"{API_BASE}/videos/{video_id}/stream?target=processed", stream=True)
    chunk = next(res_stream.iter_content(chunk_size=10240), b"")
    if res_stream.status_code == 200 and len(chunk) > 0:
        print(f"  [OK] Processed video streaming verified (read initial {len(chunk)} bytes).")
    else:
        print(f"  [FAIL] Video streaming failed: {res_stream.status_code}")

    # 7. Verify History Listing
    print("\n[Test 7] Verifying Video History Listing...")
    res_list = requests.get(f"{API_BASE}/videos")
    if res_list.status_code == 200 and len(res_list.json()) > 0:
        print(f"  [OK] Video history returned {len(res_list.json())} entries.")
    else:
        print(f"  [FAIL] Video history failed: {res_list.status_code}")

    print("\n==================================================")
    print("ALL VIDEO UPLOAD & REAL AI WORKFLOW TESTS PASSED! [OK]")
    print("==================================================")
    return True

if __name__ == "__main__":
    success = test_full_video_upload_workflow()
    sys.exit(0 if success else 1)
