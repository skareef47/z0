import os
import glob
import logging
from typing import Dict, Any, List

logger = logging.getLogger(__name__)


def discover_and_validate_models(models_dir: str = "models") -> Dict[str, Any]:
    """
    Scans the models directory, inspects all local .pt files,
    extracts metadata (task, classes, keypoints), classifies model roles,
    and returns a structured registry without triggering network downloads.
    """
    # Resolve directory relative to backend or current working directory
    resolved_dir = os.path.abspath(models_dir)
    if not os.path.isdir(resolved_dir):
        alt_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../models"))
        if os.path.isdir(alt_dir):
            resolved_dir = alt_dir

    pt_files = glob.glob(os.path.join(resolved_dir, "*.pt"))
    registry = []

    for file_path in pt_files:
        filename = os.path.basename(file_path)
        file_size_mb = round(os.path.getsize(file_path) / (1024 * 1024), 2)
        model_info: Dict[str, Any] = {
            "filename": filename,
            "path": file_path,
            "size_mb": file_size_mb,
            "task": "unknown",
            "model_type": "other",
            "classes": [],
            "classes_count": 0,
            "keypoints_count": None,
            "status": "UNLOADED",
            "error": None
        }

        try:
            from ultralytics import YOLO
            # Safe local load
            model = YOLO(file_path)
            task = getattr(model, "task", "unknown")
            model_info["task"] = task

            # Extract class names
            raw_names = getattr(model, "names", {})
            if isinstance(raw_names, dict):
                names_list = [raw_names[k] for k in sorted(raw_names.keys())]
            elif isinstance(raw_names, list):
                names_list = raw_names
            else:
                names_list = []

            model_info["classes"] = names_list
            model_info["classes_count"] = len(names_list)

            # Determine task & classification
            names_lower = [str(n).lower() for n in names_list]

            if task == "pose" or "pose" in filename.lower():
                model_info["model_type"] = "pose estimation"
                model_info["keypoints_count"] = 17  # Standard COCO skeleton
                model_info["status"] = "READY"
            elif any(f in name for name in names_lower for f in ["fall", "falling", "fallen", "slip"]):
                model_info["model_type"] = "fall detection"
                model_info["status"] = "READY"
            elif any(p in name for name in names_lower for p in ["person", "human", "pedestrian"]):
                model_info["model_type"] = "person detection"
                model_info["status"] = "READY"
            else:
                model_info["model_type"] = f"custom {task}" if task != "unknown" else "other"
                model_info["status"] = "READY"

        except Exception as e:
            model_info["status"] = "ERROR"
            model_info["error"] = str(e)

        registry.append(model_info)

    return {
        "models_dir": resolved_dir,
        "total_models_found": len(registry),
        "registry": registry
    }


def format_registry_report(discovery_result: Dict[str, Any]) -> str:
    """Formats model discovery output into the exact standard report representation."""
    lines = [
        "====================================",
        "CrowdSafe AI Model Registry",
        "===================================="
    ]

    registry = discovery_result.get("registry", [])
    if not registry:
        lines.append(f"Directory: {discovery_result.get('models_dir')}")
        lines.append("No .pt model files found in models directory.")
        lines.append("To integrate your trained models, drop *.pt files into backend/models/.")
    else:
        for m in registry:
            lines.append(f"\nFile: {m['filename']} ({m['size_mb']} MB)")
            lines.append(f"Task: {m['task']} ({m['model_type']})")
            if m.get("keypoints_count"):
                lines.append(f"Keypoints: {m['keypoints_count']} body landmarks")
            if m.get("classes"):
                cls_preview = ", ".join(m["classes"][:10])
                if len(m["classes"]) > 10:
                    cls_preview += f" ... (+{len(m['classes']) - 10} more)"
                lines.append(f"Classes: [{cls_preview}]")
            if m.get("error"):
                lines.append(f"Error: {m['error']}")
            lines.append(f"Status: {m['status']}")

    lines.append("\n====================================")
    return "\n".join(lines)


if __name__ == "__main__":
    result = discover_and_validate_models()
    print(format_registry_report(result))
