from typing import List, Dict, Any, Tuple
from app.config import settings


class CrowdDensityEngine:
    """
    Crowd Density & Zone Analysis Engine.
    Divides the monitoring area into configurable zones, counts occupants,
    and computes density percentages and threshold states.
    """

    def __init__(self, zone_capacities: Dict[str, int] = None):
        self.zone_capacities = zone_capacities or settings.ZONE_CAPACITIES
        # Default 4-quadrant screen zones (normalized coordinates: 0.0 to 1.0)
        self.zone_definitions = {
            "A": {"name": "Zone A - Main Entrance", "bbox": [0.0, 0.0, 0.5, 0.5], "capacity": self.zone_capacities.get("A", 30)},
            "B": {"name": "Zone B - Central Plaza", "bbox": [0.5, 0.0, 1.0, 0.5], "capacity": self.zone_capacities.get("B", 25)},
            "C": {"name": "Zone C - Escalators / Corridor", "bbox": [0.0, 0.5, 0.5, 1.0], "capacity": self.zone_capacities.get("C", 20)},
            "D": {"name": "Zone D - Exit Lobby", "bbox": [0.5, 0.5, 1.0, 1.0], "capacity": self.zone_capacities.get("D", 15)},
        }

    def assign_zone(self, bbox: List[float], frame_width: int = 1280, frame_height: int = 720) -> str:
        """Assigns person to a zone based on bottom-center feet coordinate."""
        x1, y1, x2, y2 = bbox
        feet_x = (x1 + x2) / 2.0 / max(1.0, frame_width)
        feet_y = y2 / max(1.0, frame_height)

        for zone_key, z_def in self.zone_definitions.items():
            zx1, zy1, zx2, zy2 = z_def["bbox"]
            if zx1 <= feet_x <= zx2 and zy1 <= feet_y <= zy2:
                return zone_key

        return "A"  # Default fallback

    def calculate_density(
        self,
        tracked_persons: List[Dict[str, Any]],
        frame_width: int = 1280,
        frame_height: int = 720
    ) -> Tuple[Dict[str, Dict[str, Any]], str]:
        """
        Calculates occupancy and density level for every zone.
        Returns:
            - Dict of zone analytics (people count, density level, status, percentage)
            - Overall scene density level (NORMAL, MEDIUM, HIGH)
        """
        zone_counts = {"A": 0, "B": 0, "C": 0, "D": 0}

        for person in tracked_persons:
            bbox = person.get("bbox", [0, 0, 0, 0])
            zone = self.assign_zone(bbox, frame_width, frame_height)
            person["zone"] = zone
            zone_counts[zone] = zone_counts.get(zone, 0) + 1

        results = {}
        highest_density_score = 0.0

        for z_key, count in zone_counts.items():
            capacity = self.zone_capacities.get(z_key, 25)
            ratio = count / max(1, capacity)
            highest_density_score = max(highest_density_score, ratio)

            if ratio >= settings.ZONE_DANGER_DENSITY:
                density = "HIGH"
                status = "DANGER"
            elif ratio >= settings.ZONE_WARNING_DENSITY:
                density = "MEDIUM"
                status = "WARNING"
            else:
                density = "NORMAL"
                status = "SAFE"

            results[z_key] = {
                "people": count,
                "density": density,
                "status": status,
                "percentage": round(min(100.0, ratio * 100), 1),
                "capacity": capacity
            }

        # Determine overall scene density
        if highest_density_score >= settings.ZONE_DANGER_DENSITY:
            overall_density = "HIGH"
        elif highest_density_score >= settings.ZONE_WARNING_DENSITY:
            overall_density = "MEDIUM"
        else:
            overall_density = "NORMAL"

        return results, overall_density
