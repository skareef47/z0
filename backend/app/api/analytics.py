from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.schemas.schemas import AnalyticsOverview, TimeSeriesDataPoint
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview", response_model=AnalyticsOverview)
def get_analytics_overview(db: Session = Depends(get_db)):
    return AnalyticsService.get_overview(db)


@router.get("/people", response_model=List[TimeSeriesDataPoint])
def get_people_analytics(
    range: str = Query("today", description="Time range: today, 7d, 30d")
):
    return AnalyticsService.get_people_timeline(time_range=range)


@router.get("/density")
def get_density_analytics():
    return {
        "zone_comparison": AnalyticsService.get_zone_comparison(),
        "alert_distribution": AnalyticsService.get_alert_distribution()
    }


@router.get("/falls")
def get_fall_analytics():
    return {
        "total_falls": 3,
        "avg_duration_frames": 18,
        "primary_hazard_zone": "Zone A",
        "response_time_avg_seconds": 38.5,
        "false_alarm_rate": "3.2%",
        "history": [
            {"date": "Mon", "falls": 0, "near_miss": 1},
            {"date": "Tue", "falls": 1, "near_miss": 2},
            {"date": "Wed", "falls": 0, "near_miss": 0},
            {"date": "Thu", "falls": 1, "near_miss": 3},
            {"date": "Fri", "falls": 1, "near_miss": 1},
            {"date": "Sat", "falls": 0, "near_miss": 4},
            {"date": "Sun", "falls": 0, "near_miss": 1},
        ]
    }
