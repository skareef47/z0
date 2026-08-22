from typing import List, Dict, Any


class RiskEngine:
    """
    Threat & Safety Risk Assessment Engine.
    Evaluates multi-modal data streams (confirmed falls, crowd threshold violations, camera anomalies)
    to compute global system state: SAFE, WARNING, DANGER.
    """

    def evaluate_risk(
        self,
        fall_events: List[Dict[str, Any]],
        zones: Dict[str, Dict[str, Any]],
        camera_online: bool = True
    ) -> str:
        """
        Determines overall system threat state.
        Priority:
        1. Confirmed Fall Event -> DANGER
        2. High Zone Density / Danger threshold breach -> DANGER
        3. Camera Offline / Warning Density -> WARNING
        4. Nominal operational status -> SAFE
        """
        if not camera_online:
            return "WARNING"

        # Rule 1: Fall Detected immediately triggers DANGER
        if len(fall_events) > 0:
            return "DANGER"

        # Rule 2: Check zone danger states
        for z_data in zones.values():
            if z_data.get("status") == "DANGER":
                return "DANGER"

        # Rule 3: Check zone warning states
        for z_data in zones.values():
            if z_data.get("status") == "WARNING":
                return "WARNING"

        # Rule 4: Otherwise Safe
        return "SAFE"
