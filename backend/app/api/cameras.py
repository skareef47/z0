from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.database.models import Camera, Zone
from app.schemas.schemas import CameraCreate, CameraUpdate, CameraResponse

router = APIRouter(prefix="/cameras", tags=["Cameras"])


def _seed_default_cameras(db: Session):
    if db.query(Camera).count() == 0:
        default_cams = [
            Camera(
                name="Main Entrance CAM-01",
                url="0",
                location="Terminal 1 - Main Entrance",
                status="active",
                fps=30,
                resolution="1920x1080",
                zone_assignment="Zone A, Zone B"
            ),
            Camera(
                name="North Concourse CAM-02",
                url="sample_video_north.mp4",
                location="North Concourse Wing",
                status="active",
                fps=30,
                resolution="1920x1080",
                zone_assignment="Zone B, Zone C"
            ),
            Camera(
                name="Escalator Hub CAM-03",
                url="sample_video_escalator.mp4",
                location="Level 2 Escalators",
                status="active",
                fps=30,
                resolution="1920x1080",
                zone_assignment="Zone C"
            ),
            Camera(
                name="Exit Lobby CAM-04",
                url="rtsp://192.168.1.104:554/live",
                location="South Exit Corridor",
                status="active",
                fps=30,
                resolution="1920x1080",
                zone_assignment="Zone D"
            ),
        ]
        for cam in default_cams:
            db.add(cam)
        db.commit()


@router.get("", response_model=List[CameraResponse])
def get_all_cameras(db: Session = Depends(get_db)):
    _seed_default_cameras(db)
    return db.query(Camera).filter(Camera.is_active == True).all()


@router.post("", response_model=CameraResponse, status_code=status.HTTP_201_CREATED)
def create_camera(payload: CameraCreate, db: Session = Depends(get_db)):
    camera = Camera(**payload.model_dump())
    db.add(camera)
    db.commit()
    db.refresh(camera)
    return camera


@router.get("/{camera_id}", response_model=CameraResponse)
def get_camera_by_id(camera_id: int, db: Session = Depends(get_db)):
    camera = db.query(Camera).filter(Camera.id == camera_id).first()
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")
    return camera


@router.put("/{camera_id}", response_model=CameraResponse)
def update_camera(camera_id: int, payload: CameraUpdate, db: Session = Depends(get_db)):
    camera = db.query(Camera).filter(Camera.id == camera_id).first()
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")

    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(camera, key, value)

    db.commit()
    db.refresh(camera)
    return camera


@router.delete("/{camera_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_camera(camera_id: int, db: Session = Depends(get_db)):
    camera = db.query(Camera).filter(Camera.id == camera_id).first()
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")
    camera.is_active = False
    db.commit()
    return None
