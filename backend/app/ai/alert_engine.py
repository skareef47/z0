import time
import logging
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.database.models import Alert, FallEvent, CrowdEvent

logger = logging.getLogger(__name__)


class AlertEngine:
    """
    Alert Dispatch & Debounce Engine.
    Detects threshold violations and fall events, manages alert lifecycle,
    prevents duplicate spam alerts with cooldown windows, and persists to database.
    """

    def __init__(self, alert_cooldown_seconds: int = 15):
        self.cooldown_seconds = alert_cooldown_seconds
        # key: (alert_type, zone_or_person) -> last_dispatched_timestamp
        self._last_alert_time: Dict[str, float] = {}

    def process_events(
        self,
        db: Optional[Session],
        camera_id: int,
        fall_items: List[Dict[str, Any]],
        zones: Dict[str, Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        """
        Evaluates current frame metrics and generates new alerts if cooldowns permit.
        """
        generated_alerts = []
        now = time.time()

        # 1. Fall Alerts
        for fall in fall_items:
            pid = fall.get("person_id")
            zone = fall.get("zone", "A")
            conf = fall.get("confidence", 0.91)
            dur = fall.get("duration_frames", 15)

            dedup_key = f"FALL_{camera_id}_{pid}"
            if now - self._last_alert_time.get(dedup_key, 0) > self.cooldown_seconds:
                self._last_alert_time[dedup_key] = now
                alert_dict = {
                    "alert_type": "FALL_DETECTED",
                    "severity": "CRITICAL",
                    "camera_id": camera_id,
                    "zone_id": zone,
                    "person_id": pid,
                    "title": f"CRITICAL: Human Fall Detected (ID #{pid})",
                    "message": f"Possible human fall detected in Zone {zone} with {int(conf*100)}% confidence ({dur} frames).",
                    "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S")
                }
                generated_alerts.append(alert_dict)

                if db:
                    try:
                        # Create FallEvent record
                        fall_rec = FallEvent(
                            camera_id=camera_id,
                            person_id=pid,
                            zone_id=zone,
                            confidence=conf,
                            duration_frames=dur,
                            status="CONFIRMED"
                        )
                        db.add(fall_rec)

                        # Create Alert record
                        alert_rec = Alert(
                            alert_type="FALL_DETECTED",
                            severity="CRITICAL",
                            camera_id=camera_id,
                            zone_id=zone,
                            person_id=pid,
                            title=alert_dict["title"],
                            message=alert_dict["message"],
                            status="ACTIVE"
                        )
                        db.add(alert_rec)
                        db.commit()
                    except Exception as e:
                        db.rollback()
                        logger.error(f"Error persisting fall alert to database: {e}")

        # 2. High Crowd Density Alerts
        for z_key, z_data in zones.items():
            if z_data.get("status") == "DANGER":
                dedup_key = f"DENSITY_DANGER_{camera_id}_{z_key}"
                if now - self._last_alert_time.get(dedup_key, 0) > self.cooldown_seconds * 2:
                    self._last_alert_time[dedup_key] = now
                    people = z_data.get("people", 0)
                    capacity = z_data.get("capacity", 30)

                    alert_dict = {
                        "alert_type": "HIGH_CROWD_DENSITY",
                        "severity": "HIGH",
                        "camera_id": camera_id,
                        "zone_id": z_key,
                        "title": f"DANGER: Severe Crowd Congestion in Zone {z_key}",
                        "message": f"Zone {z_key} occupancy reached {people}/{capacity} people ({z_data.get('percentage')}%), exceeding danger threshold.",
                        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S")
                    }
                    generated_alerts.append(alert_dict)

                    if db:
                        try:
                            crowd_rec = CrowdEvent(
                                camera_id=camera_id,
                                zone_id=z_key,
                                people_count=people,
                                density_level="HIGH",
                                threshold=0.85
                            )
                            db.add(crowd_rec)
                            alert_rec = Alert(
                                alert_type="HIGH_CROWD_DENSITY",
                                severity="HIGH",
                                camera_id=camera_id,
                                zone_id=z_key,
                                title=alert_dict["title"],
                                message=alert_dict["message"],
                                status="ACTIVE"
                            )
                            db.add(alert_rec)
                            db.commit()
                        except Exception as e:
                            db.rollback()
                            logger.error(f"Error persisting density alert: {e}")

        return generated_alerts
