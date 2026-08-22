import os
import uuid
import shutil
import logging
from typing import List, Optional
import cv2
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, BackgroundTasks, status
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.database.models import Video
from app.config import settings
from app.services.video_analysis_service import VideoAnalysisService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/videos", tags=["Videos"])
analysis_service = VideoAnalysisService()

MAX_FILE_SIZE_BYTES = 500 * 1024 * 1024  # 500 MB limit


@router.post("/upload")
async def upload_video(file: UploadFile = File(...), db: Session = Depends(get_db)):
    """
    Receives an uploaded video file, validates .mp4 format and size, probes video properties,
    and registers a Video record in SQLite.
    """
    original_filename = file.filename or "uploaded_video.mp4"
    ext = os.path.splitext(original_filename)[1].lower()

    if ext != ".mp4":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Only .mp4 video files are supported."
        )

    # Prepare storage directory
    video_dir = os.path.abspath(settings.VIDEO_DIR)
    os.makedirs(video_dir, exist_ok=True)

    # Generate safe unique filename
    safe_uid = uuid.uuid4().hex[:12]
    safe_basename = "".join(c for c in os.path.splitext(original_filename)[0] if c.isalnum() or c in ("-", "_")).strip()
    if not safe_basename:
        safe_basename = "video"
    saved_filename = f"{safe_basename}_{safe_uid}.mp4"
    save_path = os.path.join(video_dir, saved_filename)

    # Stream write to disk
    total_bytes = 0
    try:
        with open(save_path, "wb") as buffer:
            while chunk := await file.read(1024 * 1024):  # 1MB chunks
                total_bytes += len(chunk)
                if total_bytes > MAX_FILE_SIZE_BYTES:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail="File size exceeds the 500MB maximum limit."
                    )
                buffer.write(chunk)
    except HTTPException:
        if os.path.isfile(save_path):
            os.remove(save_path)
        raise
    except Exception as e:
        if os.path.isfile(save_path):
            os.remove(save_path)
        logger.error(f"Failed to save uploaded file: {e}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Failed to save video: {e}")

    file_size_mb = round(total_bytes / (1024 * 1024), 2)

    # Probe video metadata using OpenCV
    cap = cv2.VideoCapture(save_path)
    if not cap.isOpened():
        if os.path.isfile(save_path):
            os.remove(save_path)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file appears corrupted or is not a valid MP4 video."
        )

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()

    duration_sec = round(total_frames / max(1.0, fps), 2)

    video_record = Video(
        filename=saved_filename,
        original_name=original_filename,
        file_path=save_path,
        file_size_mb=file_size_mb,
        status="UPLOADED",
        duration_seconds=duration_sec,
        resolution=f"{width}x{height}",
        fps=fps,
        total_frames=total_frames,
        processed_frames=0
    )
    db.add(video_record)
    db.commit()
    db.refresh(video_record)

    logger.info(f"Video uploaded successfully: ID={video_record.id}, Name='{original_filename}', Frames={total_frames}")

    return {
        "id": video_record.id,
        "video_id": video_record.id,
        "filename": video_record.filename,
        "original_name": video_record.original_name,
        "status": video_record.status,
        "duration_seconds": video_record.duration_seconds,
        "resolution": video_record.resolution,
        "fps": video_record.fps,
        "total_frames": video_record.total_frames,
        "file_size_mb": video_record.file_size_mb,
        "message": "Video successfully uploaded and ready for Real AI Analysis."
    }


@router.post("/{video_id}/process")
async def start_video_processing(video_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """
    Triggers asynchronous frame-by-frame Real AI analysis on the uploaded MP4 video.
    """
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")

    job = analysis_service.get_job(video_id)
    if job and job.status == "PROCESSING":
        return {
            "video_id": video_id,
            "status": "PROCESSING",
            "message": "AI analysis is already running for this video."
        }

    try:
        started_job = await analysis_service.start_analysis(video_id)
        return {
            "video_id": video_id,
            "status": started_job.status,
            "total_frames": video.total_frames,
            "message": "Real AI Video Analysis started successfully."
        }
    except Exception as e:
        logger.error(f"Could not start AI analysis on video {video_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to start AI analysis: {e}")


@router.post("/{video_id}/pause")
def pause_video_processing(video_id: int):
    """Toggles pause/resume state on the active processing job."""
    success = analysis_service.pause_job(video_id)
    if not success:
        raise HTTPException(status_code=400, detail="Video is not currently processing.")
    job = analysis_service.get_job(video_id)
    return {"video_id": video_id, "status": job.status if job else "UNKNOWN"}


@router.post("/{video_id}/stop")
def stop_video_processing(video_id: int):
    """Stops the active video analysis job."""
    success = analysis_service.stop_job(video_id)
    if not success:
        raise HTTPException(status_code=400, detail="Video job cannot be stopped.")
    return {"video_id": video_id, "status": "STOPPED"}


@router.get("/{video_id}/status")
def get_video_processing_status(video_id: int, db: Session = Depends(get_db)):
    """Returns real-time processing metrics, progress percentage, and speed."""
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")

    job = analysis_service.get_job(video_id)
    if job:
        return {
            "video_id": video.id,
            "filename": video.original_name,
            "status": job.status,
            "total_frames": job.total_frames or video.total_frames,
            "processed_frames": job.processed_frames,
            "progress_percentage": job.progress_percentage,
            "processing_fps": job.processing_fps,
            "elapsed_time": job.elapsed_time,
            "estimated_remaining_time": job.estimated_remaining_time,
            "error_message": job.error_message or video.error_message
        }

    return {
        "video_id": video.id,
        "filename": video.original_name,
        "status": video.status,
        "total_frames": video.total_frames,
        "processed_frames": video.processed_frames,
        "progress_percentage": video.progress_percentage,
        "processing_fps": video.processing_fps,
        "elapsed_time": 0.0,
        "estimated_remaining_time": 0.0,
        "error_message": video.error_message
    }


@router.get("")
def list_videos(db: Session = Depends(get_db)):
    """Lists all uploaded videos and analysis history."""
    videos = db.query(Video).order_by(Video.uploaded_at.desc()).all()
    results = []
    for v in videos:
        results.append({
            "id": v.id,
            "filename": v.filename,
            "original_name": v.original_name,
            "file_size_mb": v.file_size_mb,
            "status": v.status,
            "duration_seconds": v.duration_seconds,
            "resolution": v.resolution,
            "fps": v.fps,
            "total_frames": v.total_frames,
            "processed_frames": v.processed_frames,
            "processing_fps": v.processing_fps,
            "peak_people": v.peak_people,
            "average_people": v.average_people,
            "unique_tracks": v.unique_tracks,
            "confirmed_falls": v.confirmed_falls,
            "total_alerts": v.total_alerts,
            "peak_density": v.peak_density,
            "overall_risk": v.overall_risk,
            "uploaded_at": v.uploaded_at.isoformat() if v.uploaded_at else None,
            "completed_at": v.completed_at.isoformat() if v.completed_at else None,
            "has_processed_video": bool(v.output_video_path and os.path.isfile(v.output_video_path)),
            "has_report_json": bool(v.report_json_path and os.path.isfile(v.report_json_path)),
            "has_report_md": bool(v.report_md_path and os.path.isfile(v.report_md_path))
        })
    return results


@router.get("/{video_id}")
def get_video_details(video_id: int, db: Session = Depends(get_db)):
    """Returns complete metadata and analysis statistics for a single video."""
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")

    return {
        "id": video.id,
        "filename": video.filename,
        "original_name": video.original_name,
        "file_size_mb": video.file_size_mb,
        "status": video.status,
        "duration_seconds": video.duration_seconds,
        "resolution": video.resolution,
        "fps": video.fps,
        "total_frames": video.total_frames,
        "processed_frames": video.processed_frames,
        "processing_fps": video.processing_fps,
        "peak_people": video.peak_people,
        "average_people": video.average_people,
        "unique_tracks": video.unique_tracks,
        "fall_candidates": video.fall_candidates,
        "confirmed_falls": video.confirmed_falls,
        "total_alerts": video.total_alerts,
        "peak_density": video.peak_density,
        "overall_risk": video.overall_risk,
        "uploaded_at": video.uploaded_at.isoformat() if video.uploaded_at else None,
        "completed_at": video.completed_at.isoformat() if video.completed_at else None,
        "has_processed_video": bool(video.output_video_path and os.path.isfile(video.output_video_path)),
        "has_report_json": bool(video.report_json_path and os.path.isfile(video.report_json_path)),
        "has_report_md": bool(video.report_md_path and os.path.isfile(video.report_md_path))
    }


@router.get("/{video_id}/stream")
def stream_video(video_id: int, target: str = "original", db: Session = Depends(get_db)):
    """
    Streams the original or annotated video for in-browser HTML5 video players.
    """
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")

    file_path = video.output_video_path if target == "processed" else video.file_path

    if not file_path or not os.path.isfile(file_path):
        raise HTTPException(status_code=404, detail=f"{target.capitalize()} video file not found on server.")

    return FileResponse(file_path, media_type="video/mp4", filename=os.path.basename(file_path))


@router.get("/{video_id}/download/video")
def download_processed_video(video_id: int, db: Session = Depends(get_db)):
    """Download the annotated output MP4 video."""
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video or not video.output_video_path or not os.path.isfile(video.output_video_path):
        raise HTTPException(status_code=404, detail="Processed video file not available.")

    return FileResponse(
        video.output_video_path,
        media_type="video/mp4",
        filename=f"{os.path.splitext(video.original_name)[0]}_annotated.mp4"
    )


@router.get("/{video_id}/download/report/json")
def download_json_report(video_id: int, db: Session = Depends(get_db)):
    """Download the analysis JSON report."""
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video or not video.report_json_path or not os.path.isfile(video.report_json_path):
        raise HTTPException(status_code=404, detail="JSON report not available.")

    return FileResponse(
        video.report_json_path,
        media_type="application/json",
        filename=f"{os.path.splitext(video.original_name)[0]}_report.json"
    )


@router.get("/{video_id}/download/report/md")
def download_markdown_report(video_id: int, db: Session = Depends(get_db)):
    """Download the analysis Markdown report."""
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video or not video.report_md_path or not os.path.isfile(video.report_md_path):
        raise HTTPException(status_code=404, detail="Markdown report not available.")

    return FileResponse(
        video.report_md_path,
        media_type="text/markdown",
        filename=f"{os.path.splitext(video.original_name)[0]}_report.md"
    )


@router.delete("/{video_id}")
def delete_video(video_id: int, db: Session = Depends(get_db)):
    """Deletes a video record and its associated output files."""
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")

    # Stop active job if running
    analysis_service.stop_job(video_id)

    # Clean up output files (keep original safe or delete if user wishes)
    if video.output_video_path and os.path.isfile(video.output_video_path):
        try:
            os.remove(video.output_video_path)
        except Exception:
            pass

    if video.report_json_path and os.path.isfile(video.report_json_path):
        try:
            os.remove(video.report_json_path)
        except Exception:
            pass

    if video.report_md_path and os.path.isfile(video.report_md_path):
        try:
            os.remove(video.report_md_path)
        except Exception:
            pass

    db.delete(video)
    db.commit()

    return {"video_id": video_id, "message": "Video record and associated outputs deleted successfully."}
