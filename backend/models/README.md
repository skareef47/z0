# CrowdSafe AI Model Directory

This directory stores pretrained and custom-trained AI models for the CrowdSafe AI pipeline.

## Default Pretrained Models
- `yolov8m.pt` (or `yolov8n.pt` for lightweight CPU): Pretrained person detection model (class 0: person). Ultralytics will automatically download this model on first run if not present.
- `yolov8m-pose.pt` (or `yolov8n-pose.pt`): Pretrained 17-keypoint body pose estimator.

## Future Custom Fall Detection Model
- `best.pt`: Drop your custom-trained YOLOv8 / pose-classifier fall detection model into this directory. The `FallDetector` in `app/ai/fall_detection.py` will automatically detect and load it to enhance or replace the temporal heuristic.
