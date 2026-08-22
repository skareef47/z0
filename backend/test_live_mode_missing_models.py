import sys
import os
import asyncio
import json

# Ensure app package is importable
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.services.video_processor import VideoProcessor

async def test_live_unconfigured_mode():
    print("==================================================")
    print("Testing LIVE AI Mode with Unconfigured/Missing Models...")
    print("==================================================")

    processor = VideoProcessor(camera_id=1)
    processor.set_mode("live")

    # Call _process_live_frame
    payload = await processor._process_live_frame()

    print(f"[OK] Mode: {payload.get('mode')}")
    print(f"[OK] Models Configured: {payload.get('models_configured')}")
    print(f"[OK] Notice: {payload.get('notice')}")
    print(f"[OK] People Count: {payload.get('people_count')}")
    print(f"[OK] Active Tracks: {payload.get('active_tracks')}")
    print(f"[OK] Status: {payload.get('status')}")

    assert payload.get("mode") == "LIVE"
    assert payload.get("models_configured") is False
    assert "not configured" in payload.get("notice", "").lower()
    assert payload.get("people_count") == 0
    assert payload.get("active_tracks") == 0

    print("\n[OK] LIVE AI Mode gracefully reports missing models with zero errors!")
    print("==================================================")

if __name__ == "__main__":
    asyncio.run(test_live_unconfigured_mode())
