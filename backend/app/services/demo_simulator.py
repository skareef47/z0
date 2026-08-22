import time
import math
import random
from typing import Dict, Any, List


class DemoSimulator:
    """
    High-Fidelity Demo Simulation Engine.
    Generates realistic real-time telemetry, crowd movements across zones,
    dynamic crowd density fluctuations, and simulated fall incidents.
    """

    def __init__(self):
        self.start_time = time.time()
        self.frame_number = 0
        self.simulated_people_count = 34
        self.active_tracks_count = 32
        self.fall_active = False
        self.fall_start_frame = 0
        self.fall_track_id = 7
        self.fall_zone = "A"

        # Pre-seed simulated people with coordinates and velocities
        self.agents = []
        for i in range(1, 40):
            zone_choice = random.choice(["A", "B", "C", "D"])
            base_x = 0.25 if zone_choice in ["A", "C"] else 0.75
            base_y = 0.25 if zone_choice in ["A", "B"] else 0.75
            self.agents.append({
                "id": i,
                "x": base_x + random.uniform(-0.15, 0.15),
                "y": base_y + random.uniform(-0.15, 0.15),
                "vx": random.uniform(-0.003, 0.003),
                "vy": random.uniform(-0.003, 0.003),
                "zone": zone_choice,
                "status": "Walking",
                "dwell": random.randint(10, 400),
                "confidence": random.uniform(0.88, 0.98),
            })

    def get_next_telemetry(self, camera_id: int = 1) -> Dict[str, Any]:
        self.frame_number += 1
        elapsed = time.time() - self.start_time

        # Periodically trigger a simulated fall incident every 40-60 seconds for demo evaluation
        cycle_sec = int(elapsed) % 50
        if 20 <= cycle_sec <= 35:
            self.fall_active = True
            fall_duration = (cycle_sec - 20) * 10
        else:
            self.fall_active = False
            fall_duration = 0

        # Update agent coordinates
        zone_counts = {"A": 0, "B": 0, "C": 0, "D": 0}
        detected_people = []

        for agent in self.agents:
            agent["x"] += agent["vx"]
            agent["y"] += agent["vy"]

            # Bounce off normalized frame edges
            if agent["x"] < 0.05 or agent["x"] > 0.95:
                agent["vx"] *= -1
            if agent["y"] < 0.05 or agent["y"] > 0.95:
                agent["vy"] *= -1

            # Determine zone
            zx = "A" if agent["x"] < 0.5 and agent["y"] < 0.5 else (
                "B" if agent["x"] >= 0.5 and agent["y"] < 0.5 else (
                    "C" if agent["x"] < 0.5 and agent["y"] >= 0.5 else "D"
                )
            )
            agent["zone"] = zx
            zone_counts[zx] += 1

            is_this_fallen = (agent["id"] == self.fall_track_id and self.fall_active)
            if is_this_fallen:
                if fall_duration >= 15:
                    status = "Fallen"
                else:
                    status = "Possible Fall"
            else:
                status = "Walking" if abs(agent["vx"]) > 0.001 else "Standing"

            # Convert to absolute bbox coordinates for 1280x720 canvas
            cx = agent["x"] * 1280
            cy = agent["y"] * 720
            w = 80 if not is_this_fallen else (140 if status == "Fallen" else 110)
            h = 160 if not is_this_fallen else (60 if status == "Fallen" else 100)

            x1 = max(0, cx - w / 2)
            y1 = max(0, cy - h / 2)
            x2 = min(1280, cx + w / 2)
            y2 = min(720, cy + h / 2)

            detected_people.append({
                "person_id": agent["id"],
                "bbox": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                "confidence": round(agent["confidence"], 2),
                "zone": zx,
                "status": status,
                "is_fallen": is_this_fallen and status == "Fallen",
                "is_possible_fall": is_this_fallen and status == "Possible Fall",
                "fall_confidence": 0.94 if is_this_fallen else 0.0,
                "fall_duration_frames": fall_duration if is_this_fallen else 0,
                "dwell_time_seconds": round(agent["dwell"] + elapsed, 1),
                "entry_time": time.strftime("%H:%M:%S", time.localtime(self.start_time - agent["dwell"]))
            })

        # Calculate Zone States
        zone_capacities = {"A": 30, "B": 25, "C": 20, "D": 15}
        zones_payload = {}
        has_zone_danger = False
        has_zone_warning = False

        for z_key, count in zone_counts.items():
            cap = zone_capacities[z_key]
            # Boost Zone A slightly during demo to show dynamic warning states
            adj_count = count + (12 if z_key == "A" and cycle_sec > 10 else 0)
            ratio = adj_count / cap

            if ratio >= 0.85:
                density = "HIGH"
                z_status = "DANGER"
                has_zone_danger = True
            elif ratio >= 0.60:
                density = "MEDIUM"
                z_status = "WARNING"
                has_zone_warning = True
            else:
                density = "NORMAL"
                z_status = "SAFE"

            zones_payload[z_key] = {
                "people": adj_count,
                "density": density,
                "status": z_status,
                "percentage": round(min(100.0, ratio * 100), 1),
                "capacity": cap
            }

        # Falls list
        falls_list = []
        if self.fall_active:
            falls_list.append({
                "person_id": self.fall_track_id,
                "zone": self.fall_zone,
                "confidence": 0.94,
                "duration_frames": max(15, fall_duration),
                "camera_id": camera_id
            })

        # Global risk status
        if len(falls_list) > 0 or has_zone_danger:
            overall_status = "DANGER"
            overall_density = "HIGH"
        elif has_zone_warning:
            overall_status = "WARNING"
            overall_density = "MEDIUM"
        else:
            overall_status = "SAFE"
            overall_density = "NORMAL"

        total_people = sum(z["people"] for z in zones_payload.values())

        return {
            "type": "telemetry",
            "mode": "DEMO",
            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
            "camera_id": camera_id,
            "people_count": total_people,
            "active_tracks": len(detected_people),
            "fall_count": len(falls_list),
            "density": overall_density,
            "status": overall_status,
            "zones": zones_payload,
            "falls": falls_list,
            "detections": detected_people,
            "detected_people": detected_people,
            "fps": 29.8,
            "frame_number": self.frame_number,
            "system_uptime_seconds": int(elapsed)
        }
