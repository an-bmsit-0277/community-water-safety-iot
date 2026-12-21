"""Alert audit listing and acknowledgement endpoints."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Alert
from app.schemas import AlertOut

router = APIRouter(prefix="/api/v1", tags=["alerts"])


@router.get("/alerts", response_model=list[AlertOut])
def list_alerts(
    acked: bool | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[AlertOut]:
    stmt = select(Alert)
    if acked is not None:
        stmt = stmt.where(Alert.acknowledged.is_(acked))
    stmt = stmt.order_by(Alert.ts.desc(), Alert.id.desc())

    rows = db.scalars(stmt).all()
    return [AlertOut.model_validate(alert) for alert in rows]


@router.post("/alerts/{alert_id}/ack", response_model=AlertOut)
def acknowledge_alert(
    alert_id: int,
    db: Session = Depends(get_db),
) -> AlertOut:
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Alert {alert_id} not found.",
        )

    alert.acknowledged = True
    alert.acked_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(alert)
    return AlertOut.model_validate(alert)
