"""Pure, unit-testable telemetry classification and rate-of-rise engine."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone

DRAINAGE_WARNING_LEVEL_PCT: float = 60.0
DRAINAGE_CRITICAL_LEVEL_PCT: float = 85.0
RAPID_RISE_THRESHOLD_PCT_PER_MIN: float = 5.0


@dataclass(frozen=True)
class AlertCandidate:
    severity: str  # "WARNING" | "CRITICAL"
    kind: str
    message: str


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def compute_rate_of_rise(
    prev_level: float | None,
    prev_ts: datetime | None,
    new_level: float,
    new_ts: datetime,
) -> float:
    """Compute rate of water level rise in percent per minute (%/min)."""
    if prev_level is None or prev_ts is None:
        return 0.0

    dt_min = (_ensure_utc(new_ts) - _ensure_utc(prev_ts)).total_seconds() / 60.0
    if dt_min <= 0.0:
        return 0.0

    return round((new_level - prev_level) / dt_min, 2)


def classify_drainage(
    level_pct: float,
    rainfall: str,
    rate_of_rise: float,
) -> str:
    """Classify storm drainage status per JalRaksha safety thresholds."""
    if level_pct >= DRAINAGE_CRITICAL_LEVEL_PCT or (
        rainfall == "heavy" and rate_of_rise >= RAPID_RISE_THRESHOLD_PCT_PER_MIN
    ):
        return "CRITICAL"

    if (
        level_pct >= DRAINAGE_WARNING_LEVEL_PCT
        or rate_of_rise >= RAPID_RISE_THRESHOLD_PCT_PER_MIN
    ):
        return "WARNING"

    return "NORMAL"


def classify_borewell(cover_open: bool) -> str:
    """Classify borewell safety state based on magnetic reed switch."""
    return "UNSAFE" if cover_open else "SECURE"


def evaluate_drainage_alerts(
    level_pct: float,
    rainfall: str,
    rate_of_rise: float,
) -> list[AlertCandidate]:
    """Build alert candidates for drainage observations breaching thresholds."""
    candidates: list[AlertCandidate] = []

    if level_pct >= DRAINAGE_CRITICAL_LEVEL_PCT:
        candidates.append(
            AlertCandidate(
                severity="CRITICAL",
                kind="WATER_LEVEL_CRITICAL",
                message=(
                    f"Drainage water level critical at {level_pct:.1f}% "
                    f"(>= {DRAINAGE_CRITICAL_LEVEL_PCT:.0f}% flood threshold)."
                ),
            )
        )
    elif level_pct >= DRAINAGE_WARNING_LEVEL_PCT:
        candidates.append(
            AlertCandidate(
                severity="WARNING",
                kind="WATER_LEVEL_HIGH",
                message=(
                    f"Drainage water level elevated at {level_pct:.1f}% "
                    f"(>= {DRAINAGE_WARNING_LEVEL_PCT:.0f}% warning threshold)."
                ),
            )
        )

    if rate_of_rise >= RAPID_RISE_THRESHOLD_PCT_PER_MIN:
        severity = "CRITICAL" if rainfall == "heavy" else "WARNING"
        candidates.append(
            AlertCandidate(
                severity=severity,
                kind="RAPID_RISE",
                message=(
                    f"Rapid water level surge of +{rate_of_rise:.2f}%/min "
                    f"detected during {rainfall} rainfall."
                ),
            )
        )

    return candidates


def evaluate_borewell_alerts(cover_open: bool) -> list[AlertCandidate]:
    """Build alert candidate when borewell cover is detected open."""
    if not cover_open:
        return []

    return [
        AlertCandidate(
            severity="CRITICAL",
            kind="BOREWELL_UNSAFE",
            message="Magnetic reed switch breach: Community Borewell #3 cover is OPEN.",
        )
    ]
