"""Telemetry ingestion and newest-first node telemetry history routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.ingestion import (
    NodeNotFoundError,
    TelemetryPayloadError,
    ingest_telemetry_record,
)
from app.models import Node, Telemetry
from app.schemas import (
    TelemetryIngestRequest,
    TelemetryIngestResponse,
    TelemetryOut,
)

router = APIRouter(prefix="/api/v1", tags=["telemetry"])
HTTP_422_UNPROCESSABLE: int = getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422)


@router.post("/telemetry", response_model=TelemetryIngestResponse)
def ingest_telemetry(
    payload: TelemetryIngestRequest,
    db: Session = Depends(get_db),
) -> TelemetryIngestResponse:
    try:
        return ingest_telemetry_record(db=db, payload=payload)
    except NodeNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except TelemetryPayloadError as exc:
        raise HTTPException(
            status_code=HTTP_422_UNPROCESSABLE,
            detail=str(exc),
        ) from exc


@router.get("/nodes/{node_id}/telemetry", response_model=list[TelemetryOut])
def get_node_telemetry(
    node_id: str,
    limit: int = Query(default=100, ge=1, le=2000),
    db: Session = Depends(get_db),
) -> list[TelemetryOut]:
    node = db.get(Node, node_id)
    if node is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Node '{node_id}' not found.",
        )

    rows = db.scalars(
        select(Telemetry)
        .where(Telemetry.node_id == node_id)
        .order_by(Telemetry.ts.desc(), Telemetry.id.desc())
        .limit(limit)
    ).all()

    return [TelemetryOut.model_validate(row) for row in rows]
