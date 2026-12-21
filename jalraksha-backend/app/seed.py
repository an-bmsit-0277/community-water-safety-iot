"""Idempotent 48-hour Yelahanka seed script runnable via `python -m app.seed`."""

from __future__ import annotations

import math
import random
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, inspect

from app.classification import (
    classify_borewell,
    classify_drainage,
    compute_rate_of_rise,
    evaluate_borewell_alerts,
    evaluate_drainage_alerts,
)
from app.database import Base, SessionLocal, engine
from app.models import Alert, Node, Telemetry

SEED_HOURS: int = 48
INTERVAL_MINUTES: int = 5
POINTS_PER_NODE: int = (SEED_HOURS * 60) // INTERVAL_MINUTES  # 576 points

_STORM_PROFILE: list[tuple[float, str]] = [
    (36.0, "light"),
    (42.0, "light"),
    (48.0, "light"),
    (54.0, "light"),
    (59.0, "light"),
    # Cloudburst surge: +32.0% in 5 minutes => +6.40 %/min, peak 91.0% CRITICAL
    (91.0, "heavy"),
    (89.2, "heavy"),
    (86.8, "heavy"),
    (85.1, "heavy"),
    (81.5, "heavy"),
    (77.5, "heavy"),
    (73.5, "heavy"),
    (69.5, "heavy"),
    (65.5, "heavy"),
    (61.5, "heavy"),
    (58.0, "light"),
    (54.8, "light"),
    (52.0, "light"),
    (49.5, "light"),
    (47.2, "light"),
    (45.2, "light"),
    (43.5, "light"),
    (42.0, "light"),
    (40.8, "light"),
    (39.6, "light"),
    (38.8, "light"),
    (38.0, "light"),
    (37.4, "light"),
    (36.8, "light"),
    (36.4, "light"),
    (36.0, "light"),
    (35.6, "light"),
    (35.2, "light"),
    (34.8, "light"),
    (34.4, "light"),
    (34.0, "light"),
]


def _ensure_current_schema() -> None:
    """Create tables, rebuilding them cleanly if legacy column names exist."""
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    expected_columns = {
        "nodes": {"id", "type", "name", "latitude", "longitude", "created_at"},
        "telemetry": {
            "id",
            "node_id",
            "ts",
            "water_level_pct",
            "rainfall",
            "cover_open",
            "rate_of_rise",
        },
        "alerts": {
            "id",
            "node_id",
            "ts",
            "severity",
            "kind",
            "message",
            "acknowledged",
            "acked_at",
        },
    }

    needs_rebuild = False
    for table_name, required_cols in expected_columns.items():
        if table_name in existing_tables:
            actual_cols = {col["name"] for col in inspector.get_columns(table_name)}
            if not required_cols.issubset(actual_cols):
                needs_rebuild = True
                break

    if needs_rebuild:
        Base.metadata.drop_all(bind=engine)

    Base.metadata.create_all(bind=engine)


def _drainage_sample(step: int, rng: random.Random) -> tuple[float, str]:
    storm_start = POINTS_PER_NODE - 14 * 12  # -14h
    storm_end = storm_start + len(_STORM_PROFILE)  # -11h

    if storm_start <= step < storm_end:
        return _STORM_PROFILE[step - storm_start]

    hours_elapsed = (step * INTERVAL_MINUTES) / 60.0
    baseline = (
        29.0
        + 4.0 * math.sin(2.0 * math.pi * hours_elapsed / 12.0)
        + rng.uniform(-0.9, 0.9)
    )
    return round(max(24.0, min(35.0, baseline)), 2), "none"


def seed() -> None:
    """Idempotently seed Yelahanka nodes, 48h telemetry, and audit alerts."""
    _ensure_current_schema()
    rng = random.Random(2026)

    now_ts = datetime.now(timezone.utc).replace(second=0, microsecond=0)
    start_ts = now_ts - timedelta(hours=SEED_HOURS)

    with SessionLocal() as db:
        db.execute(delete(Alert))
        db.execute(delete(Telemetry))
        db.execute(delete(Node))
        db.flush()

        drain_node = Node(
            id="DRAIN-01",
            type="drainage",
            name="Ward 5 Storm Drain",
            latitude=13.1335,
            longitude=77.5674,
            created_at=start_ts,
        )
        bore_node = Node(
            id="BORE-01",
            type="borewell",
            name="Community Borewell #3",
            latitude=13.1352,
            longitude=77.5691,
            created_at=start_ts,
        )
        db.add_all([drain_node, bore_node])
        db.flush()

        storm_acked_at = now_ts - timedelta(hours=10, minutes=30)
        bore_acked_at = now_ts - timedelta(hours=5, minutes=30)

        # 1. Seed 48h drainage telemetry (576 points)
        drain_rows: list[Telemetry] = []
        drain_alerts: list[Alert] = []
        seen_drain_kinds: set[str] = set()
        prev_level: float | None = None
        prev_ts: datetime | None = None
        warning_rows = 0
        critical_rows = 0

        for step in range(POINTS_PER_NODE):
            obs_ts = start_ts + timedelta(minutes=(step + 1) * INTERVAL_MINUTES)
            level_pct, rainfall = _drainage_sample(step, rng)
            ror = compute_rate_of_rise(prev_level, prev_ts, level_pct, obs_ts)
            status_str = classify_drainage(level_pct, rainfall, ror)

            if status_str == "WARNING":
                warning_rows += 1
            elif status_str == "CRITICAL":
                critical_rows += 1

            drain_rows.append(
                Telemetry(
                    node_id="DRAIN-01",
                    ts=obs_ts,
                    water_level_pct=level_pct,
                    rainfall=rainfall,
                    cover_open=None,
                    rate_of_rise=ror,
                )
            )

            for candidate in evaluate_drainage_alerts(level_pct, rainfall, ror):
                if candidate.kind not in seen_drain_kinds:
                    seen_drain_kinds.add(candidate.kind)
                    drain_alerts.append(
                        Alert(
                            node_id="DRAIN-01",
                            ts=obs_ts,
                            severity=candidate.severity,
                            kind=candidate.kind,
                            message=candidate.message,
                            acknowledged=True,
                            acked_at=storm_acked_at,
                        )
                    )

            prev_level = level_pct
            prev_ts = obs_ts

        # 2. Seed 48h borewell telemetry (15-min open event at hours -6.0 .. -5.75)
        bore_start = POINTS_PER_NODE - 6 * 12
        bore_rows: list[Telemetry] = []
        bore_alerts: list[Alert] = []
        seen_bore_kinds: set[str] = set()
        unsafe_rows = 0

        for step in range(POINTS_PER_NODE):
            obs_ts = start_ts + timedelta(minutes=(step + 1) * INTERVAL_MINUTES)
            cover_open = bore_start <= step < bore_start + 3
            if classify_borewell(cover_open) == "UNSAFE":
                unsafe_rows += 1

            bore_rows.append(
                Telemetry(
                    node_id="BORE-01",
                    ts=obs_ts,
                    water_level_pct=None,
                    rainfall=None,
                    cover_open=cover_open,
                    rate_of_rise=None,
                )
            )

            for candidate in evaluate_borewell_alerts(cover_open):
                if candidate.kind not in seen_bore_kinds:
                    seen_bore_kinds.add(candidate.kind)
                    bore_alerts.append(
                        Alert(
                            node_id="BORE-01",
                            ts=obs_ts,
                            severity=candidate.severity,
                            kind=candidate.kind,
                            message=candidate.message,
                            acknowledged=True,
                            acked_at=bore_acked_at,
                        )
                    )

        db.add_all(drain_rows)
        db.add_all(bore_rows)
        db.add_all(drain_alerts)
        db.add_all(bore_alerts)
        db.commit()

    print(
        f"Seed complete: 2 Yelahanka nodes, {len(drain_rows)} DRAIN-01 rows "
        f"(WARNING={warning_rows}, CRITICAL={critical_rows}), "
        f"{len(bore_rows)} BORE-01 rows (UNSAFE={unsafe_rows}), "
        f"{len(drain_alerts) + len(bore_alerts)} audit alerts."
    )


if __name__ == "__main__":
    seed()
