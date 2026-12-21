"""Shared telemetry ingestion, classification, and alert-deduplication service.

Reused identically by both `POST /api/v1/telemetry` and the Wokwi MQTT listener.
"""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.classification import (
    AlertCandidate,
    classify_borewell,
    classify_drainage,
    compute_rate_of_rise,
    evaluate_borewell_alerts,
    evaluate_drainage_alerts,
)
from app.models import Alert, Node, Telemetry
from app.schemas import AlertOut, TelemetryIngestRequest, TelemetryIngestResponse


class NodeNotFoundError(LookupError):
    """Raised when telemetry targets an unregistered node ID."""


class TelemetryPayloadError(ValueError):
    """Raised when telemetry payload fields do not match the node's type."""


def _normalize_ts(ts: datetime | None) -> datetime:
    if ts is None:
        return datetime.now(timezone.utc)
    if ts.tzinfo is None:
        return ts.replace(tzinfo=timezone.utc)
    return ts.astimezone(timezone.utc)


def _create_deduped_alerts(
    db: Session,
    node_id: str,
    ts: datetime,
    candidates: list[AlertCandidate],
) -> list[Alert]:
    created: list[Alert] = []
    for candidate in candidates:
        existing_id = db.scalar(
            select(Alert.id)
            .where(
                Alert.node_id == node_id,
                Alert.kind == candidate.kind,
                Alert.acknowledged.is_(False),
            )
            .limit(1)
        )
        if existing_id is not None:
            continue

        alert = Alert(
            node_id=node_id,
            ts=ts,
            severity=candidate.severity,
            kind=candidate.kind,
            message=candidate.message,
            acknowledged=False,
            acked_at=None,
        )
        db.add(alert)
        db.flush()
        created.append(alert)
    return created


def ingest_telemetry_record(
    db: Session,
    payload: TelemetryIngestRequest,
) -> TelemetryIngestResponse:
    """Validate, persist, classify, and deduplicate alerts for one telemetry packet."""
    node = db.get(Node, payload.node_id)
    if node is None:
        raise NodeNotFoundError(f"Node '{payload.node_id}' not found.")

    obs_ts = _normalize_ts(payload.ts)
    prev_row = db.scalar(
        select(Telemetry)
        .where(Telemetry.node_id == node.id, Telemetry.ts <= obs_ts)
        .order_by(Telemetry.ts.desc(), Telemetry.id.desc())
        .limit(1)
    )

    rate_of_rise: float | None = None
    rainfall_val: str | None = payload.rainfall
    status_str: str
    candidates: list[AlertCandidate]

    if node.type == "drainage":
        if payload.cover_open is not None:
            raise TelemetryPayloadError("Drainage nodes do not accept 'cover_open'.")
        if payload.water_level_pct is None:
            raise TelemetryPayloadError("Drainage nodes require 'water_level_pct'.")

        rainfall_val = payload.rainfall or "none"
        rate_of_rise = compute_rate_of_rise(
            prev_level=prev_row.water_level_pct if prev_row is not None else None,
            prev_ts=prev_row.ts if prev_row is not None else None,
            new_level=payload.water_level_pct,
            new_ts=obs_ts,
        )
        status_str = classify_drainage(
            level_pct=payload.water_level_pct,
            rainfall=rainfall_val,
            rate_of_rise=rate_of_rise,
        )
        candidates = evaluate_drainage_alerts(
            level_pct=payload.water_level_pct,
            rainfall=rainfall_val,
            rate_of_rise=rate_of_rise,
        )
    elif node.type == "borewell":
        if payload.water_level_pct is not None or payload.rainfall is not None:
            raise TelemetryPayloadError(
                "Borewell nodes do not accept 'water_level_pct' or 'rainfall'."
            )
        if payload.cover_open is None:
            raise TelemetryPayloadError("Borewell nodes require 'cover_open'.")

        status_str = classify_borewell(cover_open=payload.cover_open)
        candidates = evaluate_borewell_alerts(cover_open=payload.cover_open)
    else:
        raise TelemetryPayloadError(f"Unsupported node type '{node.type}'.")

    telemetry_row = Telemetry(
        node_id=node.id,
        ts=obs_ts,
        water_level_pct=payload.water_level_pct,
        rainfall=rainfall_val,
        cover_open=payload.cover_open,
        rate_of_rise=rate_of_rise,
    )
    db.add(telemetry_row)
    db.flush()

    created_alerts = _create_deduped_alerts(
        db=db,
        node_id=node.id,
        ts=obs_ts,
        candidates=candidates,
    )
    db.commit()

    return TelemetryIngestResponse(
        stored=True,
        status=status_str,
        rate_of_rise=rate_of_rise,
        alerts_created=[AlertOut.model_validate(a) for a in created_alerts],
    )
