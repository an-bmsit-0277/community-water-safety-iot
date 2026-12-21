"""Pydantic v2 request and response schemas for JalRaksha API."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

NodeTypeLiteral = Literal["drainage", "borewell"]
RainfallLiteral = Literal["none", "light", "heavy"]
AlertSeverityLiteral = Literal["WARNING", "CRITICAL"]
NodeStatusLiteral = Literal["NORMAL", "WARNING", "CRITICAL", "SECURE", "UNSAFE"]


class TelemetryIngestRequest(BaseModel):
    node_id: str = Field(..., min_length=1, max_length=64)
    ts: datetime | None = None
    water_level_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    rainfall: RainfallLiteral | None = None
    cover_open: bool | None = None


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    node_id: str
    ts: datetime
    severity: str
    kind: str
    message: str
    acknowledged: bool
    acked_at: datetime | None


class TelemetryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    node_id: str
    ts: datetime
    water_level_pct: float | None
    rainfall: str | None
    cover_open: bool | None
    rate_of_rise: float | None


class TelemetryIngestResponse(BaseModel):
    stored: bool
    status: str
    rate_of_rise: float | None
    alerts_created: list[AlertOut]


class LatestTelemetryOut(BaseModel):
    water_level_pct: float | None = None
    rainfall: str | None = None
    cover_open: bool | None = None
    rate_of_rise: float | None = None


class DashboardNodeOut(BaseModel):
    id: str
    type: str
    name: str
    latitude: float
    longitude: float
    status: str
    last_seen: datetime | None
    latest: LatestTelemetryOut | None


class DashboardResponse(BaseModel):
    nodes: list[DashboardNodeOut]
    active_alerts: list[AlertOut]
    recent_alerts: list[AlertOut]
