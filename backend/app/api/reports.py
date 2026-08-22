from typing import List
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.database.models import Report
from app.schemas.schemas import ReportGenerateRequest
from app.services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.post("/generate")
def generate_report(payload: ReportGenerateRequest, db: Session = Depends(get_db)):
    return ReportService.generate_report(
        db=db,
        title=payload.title or "CrowdSafe Operational Safety Report",
        report_type=payload.report_type,
        date_range=payload.date_range or "Last 24 Hours",
    )


@router.get("")
def get_all_reports(db: Session = Depends(get_db)):
    reports = db.query(Report).order_by(Report.generated_at.desc()).all()
    if len(reports) == 0:
        # Seed an initial report for immediate preview
        seeded = ReportService.generate_report(db, title="Daily Safety & Density Audit", report_type="daily")
        return [seeded]
    return reports


@router.get("/{report_id}")
def get_report_by_id(report_id: int, db: Session = Depends(get_db)):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


@router.get("/{report_id}/export/csv")
def export_report_csv(report_id: int, db: Session = Depends(get_db)):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    csv_content = ReportService.export_csv({
        "title": report.title,
        "report_type": report.report_type,
        "generated_at": report.generated_at.isoformat(),
        "metrics": report.metrics_summary or {}
    })

    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=crowdsafe_report_{report.id}.csv"}
    )
