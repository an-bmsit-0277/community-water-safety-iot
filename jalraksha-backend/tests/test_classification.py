"""Unit tests for classification engine and Wokwi MQTT payload parser."""

from __future__ import annotations

import json
import unittest
from datetime import datetime, timedelta, timezone

from app.classification import (
    classify_borewell,
    classify_drainage,
    compute_rate_of_rise,
    evaluate_borewell_alerts,
    evaluate_drainage_alerts,
)
from app.mqtt_listener import map_rain_pct, parse_wokwi_payload


class ClassificationAndMqttTests(unittest.TestCase):
    def test_compute_rate_of_rise(self) -> None:
        t0 = datetime(2026, 12, 22, 10, 0, tzinfo=timezone.utc)
        t1 = t0 + timedelta(minutes=5)
        self.assertEqual(compute_rate_of_rise(None, None, 40.0, t1), 0.0)
        self.assertEqual(compute_rate_of_rise(59.0, t0, 91.0, t1), 6.4)
        self.assertEqual(compute_rate_of_rise(60.0, t0, 50.0, t1), -2.0)
        self.assertEqual(compute_rate_of_rise(40.0, t1, 65.0, t0), 0.0)

    def test_classify_drainage(self) -> None:
        self.assertEqual(classify_drainage(32.0, "none", 0.5), "NORMAL")
        self.assertEqual(classify_drainage(60.0, "none", 0.0), "WARNING")
        self.assertEqual(classify_drainage(45.0, "light", 5.0), "WARNING")
        self.assertEqual(classify_drainage(85.0, "none", 0.0), "CRITICAL")
        self.assertEqual(classify_drainage(45.0, "heavy", 5.0), "CRITICAL")

    def test_classify_borewell(self) -> None:
        self.assertEqual(classify_borewell(False), "SECURE")
        self.assertEqual(classify_borewell(True), "UNSAFE")

    def test_alert_evaluators(self) -> None:
        self.assertEqual(evaluate_drainage_alerts(35.0, "none", 0.0), [])
        warn = evaluate_drainage_alerts(65.0, "light", 1.0)
        self.assertEqual(len(warn), 1)
        self.assertEqual(warn[0].severity, "WARNING")

        crit = evaluate_drainage_alerts(90.0, "heavy", 6.0)
        self.assertEqual({c.kind for c in crit}, {"WATER_LEVEL_CRITICAL", "RAPID_RISE"})
        self.assertTrue(all(c.severity == "CRITICAL" for c in crit))

        self.assertEqual(evaluate_borewell_alerts(False), [])
        bore = evaluate_borewell_alerts(True)
        self.assertEqual(len(bore), 1)
        self.assertEqual(bore[0].severity, "CRITICAL")
        self.assertEqual(bore[0].kind, "BOREWELL_UNSAFE")

    def test_wokwi_mqtt_payload_mapping(self) -> None:
        self.assertEqual(map_rain_pct(0), "none")
        self.assertEqual(map_rain_pct(19.9), "none")
        self.assertEqual(map_rain_pct(20.0), "light")
        self.assertEqual(map_rain_pct(59.9), "light")
        self.assertEqual(map_rain_pct(60.0), "heavy")

        sample = json.dumps(
            {
                "wifi": 1,
                "mqtt": 1,
                "water_cm": 45.2,
                "ror_cm_s": 1.20,
                "rain_pct": 65,
                "drain": "NORMAL",
                "borewell": "UNSAFE",
            }
        ).encode("utf-8")

        parsed = parse_wokwi_payload(sample)
        self.assertIsNotNone(parsed)
        assert parsed is not None
        drain_req, bore_req = parsed
        self.assertEqual(drain_req.node_id, "DRAIN-01")
        self.assertEqual(drain_req.water_level_pct, 45.2)
        self.assertEqual(drain_req.rainfall, "heavy")
        self.assertEqual(bore_req.node_id, "BORE-01")
        self.assertTrue(bore_req.cover_open)

        self.assertIsNone(parse_wokwi_payload(b"not-valid-json"))


if __name__ == "__main__":
    unittest.main()
