import os
import sys
import torch
import numpy as np

# Ensure app package is importable
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from ultralytics import YOLO

def inspect_all_models():
    models_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")
    pt_files = [f for f in os.listdir(models_dir) if f.endswith(".pt")]

    cuda_available = torch.cuda.is_available()
    device_name = "CUDA" if cuda_available else "CPU"
    if cuda_available:
        device_name += f" ({torch.cuda.get_device_name(0)})"

    print("========================================")
    print("CrowdSafe AI Model Validation")
    print("========================================")
    print(f"Directory: {models_dir}")
    print(f"Total .pt files found: {len(pt_files)}")
    print(f"PyTorch Version: {torch.__version__}")
    print(f"CUDA Available: {cuda_available} (Using: {device_name})")
    print("========================================\n")

    dummy_frame = np.zeros((640, 640, 3), dtype=np.uint8)

    inspected_models = []

    for filename in pt_files:
        filepath = os.path.join(models_dir, filename)
        file_size_bytes = os.path.getsize(filepath)
        file_size_mb = round(file_size_bytes / (1024 * 1024), 2)

        print("----------------------------------------")
        print(f"File:\n{filename} ({file_size_mb} MB)")

        loaded = False
        task = "Unknown"
        classes = {}
        model_role = "Unknown"
        inference_status = "Not Run"
        error_msg = None

        try:
            model = YOLO(filepath)
            loaded = True

            # Task determination
            task = getattr(model, "task", "unknown")
            if task == "unknown" and hasattr(model, "model") and hasattr(model.model, "yaml"):
                task = model.model.yaml.get("task", "unknown")

            # Names / Classes
            raw_names = getattr(model, "names", {})
            if isinstance(raw_names, dict):
                classes = raw_names
            elif isinstance(raw_names, list):
                classes = {i: name for i, name in enumerate(raw_names)}

            # Determine Model Role
            classes_lower = [str(v).lower() for v in classes.values()]
            has_person = any(p in ["person", "human", "pedestrian"] for p in classes_lower)
            has_fall = any(f in ["fall", "falling", "fallen", "slip"] for f in classes_lower)

            if task == "pose":
                model_role = "Pose Estimation"
            elif has_fall:
                model_role = "Fall Detection"
            elif has_person or task == "detect":
                model_role = "Person Detection"
            elif task == "classify":
                model_role = "Classification"
            elif task == "segment":
                model_role = "Segmentation"
            else:
                model_role = f"Custom ({task})"

            # Run test inference on CPU/CUDA
            results = model.predict(source=dummy_frame, verbose=False)
            inference_status = f"SUCCESS (Output shapes: {len(results)} results)"

        except Exception as e:
            loaded = False
            error_msg = str(e)
            inference_status = f"FAILED: {e}"

        print(f"\nTask:\n{task}")
        print(f"\nClasses ({len(classes)} total):")
        # Format classes preview
        if classes:
            class_preview = [f"{k}: '{v}'" for k, v in list(classes.items())[:8]]
            if len(classes) > 8:
                class_preview.append(f"... (+{len(classes)-8} more)")
            print(f"[{', '.join(class_preview)}]")
            # Look up person class ID explicitly
            person_ids = [k for k, v in classes.items() if str(v).lower() in ["person", "human", "pedestrian"]]
            if person_ids:
                print(f"-> Person class identified at ID: {person_ids}")
        else:
            print("None")

        print(f"\nModel Role:\n{model_role}")
        print(f"\nLoaded:\n{'YES' if loaded else 'NO'}")
        if error_msg:
            print(f"Error:\n{error_msg}")
        print(f"\nDevice:\n{device_name}")
        print(f"\nInference Test:\n{inference_status}")
        print("----------------------------------------\n")

        inspected_models.append({
            "filename": filename,
            "filepath": filepath,
            "size_mb": file_size_mb,
            "task": task,
            "classes": classes,
            "model_role": model_role,
            "loaded": loaded,
            "device": device_name
        })

    print("========================================")
    print("Inspection Complete")
    print("========================================")
    return inspected_models

if __name__ == "__main__":
    inspect_all_models()
