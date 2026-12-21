"""Dashboard aggregate route returning nodes, latest telemetry, and alerts."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.classification import classify_borewell, classify_drainage
from app.database import get_db
from app.models import Alert, Node, Telemetry
from app.schemas import (
    AlertOut,
    DashboardNodeOut,
    DashboardResponse,
    LatestTelemetryOut,
)

router = APIRouter(prefix="/api/v1", tags=["dashboard"])


def _compute_node_status(node: Node, latest: Telemetry | None) -> str:
    if latest is None:
        return "NORMAL" if node.type == "drainage" else "SECURE"

    if node.type == "drainage":
        return classify_drainage(
            level_pct=latest.water_level_pct if latest.water_level_pct is not None else 0.0,
            rainfall=latest.rainfall if latest.rainfall is not None else "none",
            rate_of_rise=latest.rate_of_rise if latest.rate_of_rise is not None else 0.0,
        )

    return classify_borewell(cover_open=bool(latest.cover_open))


@router.get("/dashboard", response_model=DashboardResponse)
def get_dashboard(db: Session = Depends(get_db)) -> DashboardResponse:
    nodes = db.scalars(select(Node).order_by(Node.id.asc())).all()
    dashboard_nodes: list[DashboardNodeOut] = []

    for node in nodes:
        latest_row = db.scalar(
            select(Telemetry)
            .where(Telemetry.node_id == node.id)
            .order_by(Telemetry.ts.desc(), Telemetry.id.desc())
            .limit(1)
        )
        node_status = _compute_node_status(node, latest_row)
        latest_payload = (
            LatestTelemetryOut(
                water_level_pct=latest_row.water_level_pct,
                rainfall=latest_row.rainfall,
                cover_open=latest_row.cover_open,
                rate_of_rise=latest_row.rate_of_rise,
            )
            if latest_row is not None
            else None
        )
        dashboard_nodes.append(
            DashboardNodeOut(
                id=node.id,
                type=node.type,
                name=node.name,
                latitude=node.latitude,
                longitude=node.longitude,
                status=node_status,
                last_seen=latest_row.ts if latest_row is not None else None,
                latest=latest_payload,
            )
        )

    active_alerts = db.scalars(
        select(Alert)
        .where(Alert.acknowledged.is_(False))
        .order_by(Alert.ts.desc(), Alert.id.desc())
    ).all()

    recent_alerts = db.scalars(
        select(Alert).order_by(Alert.ts.desc(), Alert.id.desc()).limit(20)
    ).all()

    return DashboardResponse(
        nodes=dashboard_nodes,
        active_alerts=[AlertOut.model_validate(a) for a in active_alerts],
        recent_alerts=[AlertOut.model_validate(a) for a in recent_alerts],
    )
