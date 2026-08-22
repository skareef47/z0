import urllib.request
import json
import asyncio
import websockets

def test_rest_endpoints():
    print("Testing REST Endpoints on http://localhost:8000...")

    # Root
    req = urllib.request.urlopen("http://localhost:8000/")
    root_data = json.loads(req.read().decode())
    print(f"[OK] Root: {root_data['system']} (Version: {root_data['version']})")

    # Models status
    req = urllib.request.urlopen("http://localhost:8000/api/models/status")
    model_status = json.loads(req.read().decode())
    print(f"[OK] Models status: mode={model_status['active_mode']}, device={model_status['device']}, notice={model_status['notice']}")

    # Cameras
    req = urllib.request.urlopen("http://localhost:8000/api/cameras")
    cameras = json.loads(req.read().decode())
    print(f"[OK] Cameras API returned {len(cameras)} cameras: {[c['name'] for c in cameras]}")

    # Alerts
    req = urllib.request.urlopen("http://localhost:8000/api/alerts")
    alerts = json.loads(req.read().decode())
    print(f"[OK] Alerts API returned {len(alerts)} alerts: {[a['title'] for a in alerts[:2]]}")

    # Analytics Overview
    req = urllib.request.urlopen("http://localhost:8000/api/analytics/overview")
    analytics = json.loads(req.read().decode())
    print(f"[OK] Analytics API: Total people={analytics['total_people_today']}, Peak={analytics['peak_crowd_count']}")

    # Reports
    req = urllib.request.urlopen("http://localhost:8000/api/reports")
    reports = json.loads(req.read().decode())
    print(f"[OK] Reports API returned {len(reports)} reports: {reports[0]['title']}")


async def test_websocket_stream():
    print("\nTesting WebSocket Connection on ws://localhost:8000/ws/monitor...")
    uri = "ws://localhost:8000/ws/monitor"
    async with websockets.connect(uri) as websocket:
        print("[OK] WebSocket connected successfully.")

        # Receive 3 telemetry packets
        for i in range(3):
            message = await websocket.recv()
            data = json.loads(message)
            print(f"[OK] Received packet #{i+1}: type={data.get('type')}, mode={data.get('mode')}, people={data.get('people_count')}, status={data.get('status')}, active_tracks={data.get('active_tracks')}, fall_count={data.get('fall_count')}")

        print("[OK] WebSocket telemetry stream verified.")


if __name__ == "__main__":
    test_rest_endpoints()
    asyncio.run(test_websocket_stream())
    print("\n==================================================")
    print("ALL LIVE API & WEBSOCKET VERIFICATIONS PASSED! [OK]")
    print("==================================================")
