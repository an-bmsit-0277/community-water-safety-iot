"""Integration tests for JalRaksha REST endpoints, seed idempotency, and MQTT ingestion."""

from __future__ import annotations

import json
import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker


class BackendIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._tmpdir = tempfile.TemporaryDirectory()
        db_file = Path(cls._tmpdir.name) / "jalraksha_render_test.db"
        os.environ["DATABASE_URL"] = f"sqlite:///{db_file.as_posix()}"
        os.environ["MQTT_ENABLED"] = "false"

        from app import database, mqtt_listener as mqtt_module, seed as seed_module
        from app.main import app

        cls._prev_engine = database.engine
        cls._prev_session_local = database.SessionLocal

        test_engine = create_engine(f"sqlite:///{db_file.as_posix()}", future=True)
        test_session_local = sessionmaker[Session](
            bind=test_engine,
            autocommit=False,
            autoflush=False,
            expire_on_commit=False,
        )
        database.engine = test_engine
        database.SessionLocal = test_session_local
        seed_module.engine = test_engine
        seed_module.SessionLocal = test_session_local
        mqtt_module.SessionLocal = test_session_local

        cls._test_engine = test_engine
        cls._session_local = test_session_local
        cls.app = app

        # Run seed twice to prove idempotency
        seed_module.seed()
        seed_module.seed()

    @classmethod
    def tearDownClass(cls) -> None:
        from app import database, mqtt_listener as mqtt_module, seed as seed_module

        cls._test_engine.dispose()
        database.engine = cls._prev_engine
        database.SessionLocal = cls._prev_session_local
        seed_module.engine = cls._prev_engine
        seed_module.SessionLocal = cls._prev_session_local
        mqtt_module.SessionLocal = cls._prev_session_local
        cls._tmpdir.cleanup()

    def test_01_health_cors_and_openapi(self) -> None:
        from app.main import health_check

        self.assertEqual(health_check(), {"status": "ok"})

        cors_mw = [
            m for m in self.app.user_middleware if "CORSMiddleware" in repr(m.cls)
        ]
        self.assertEqual(len(cors_mw), 1)
        self.assertEqual(cors_mw[0].kwargs["allow_origins"], ["*"])

        paths = self.app.openapi()["paths"]
        self.assertIn("/health", paths)
        self.assertIn("/api/v1/telemetry", paths)
        self.assertIn("/api/v1/dashboard", paths)
        self.assertIn("/api/v1/nodes/{node_id}/telemetry", paths)
        self.assertIn("/api/v1/alerts/{alert_id}/ack", paths)

    def test_02_dashboard_and_newest_first_history(self) -> None:
        from app.routers.dashboard import get_dashboard
        from app.routers.telemetry import get_node_telemetry

        with self._session_local() as db:
            dashboard = get_dashboard(db=db)
            rows = get_node_telemetry(node_id="DRAIN-01", limit=10, db=db)

        self.assertEqual(len(dashboard.nodes), 2)
        by_id = {n.id: n for n in dashboard.nodes}
        self.assertEqual(by_id["DRAIN-01"].type, "drainage")
        self.assertEqual(by_id["DRAIN-01"].status, "NORMAL")
        self.assertAlmostEqual(by_id["DRAIN-01"].latitude, 13.1335, places=4)
        self.assertEqual(by_id["BORE-01"].type, "borewell")
        self.assertEqual(by_id["BORE-01"].status, "SECURE")
        self.assertEqual(dashboard.active_alerts, [])
        self.assertGreaterEqual(len(dashboard.recent_alerts), 4)

        # Newest-first ordering verified
        self.assertEqual(len(rows), 10)
        self.assertGreaterEqual(rows[0].ts, rows[-1].ts)

    def test_03_ingest_dedupe_validation_and_ack(self) -> None:
        from app.routers.alerts import acknowledge_alert
        from app.routers.telemetry import ingest_telemetry
        from app.schemas import TelemetryIngestRequest

        with self._session_local() as db:
            with self.assertRaises(HTTPException) as bad_ctx:
                ingest_telemetry(
                    payload=TelemetryIngestRequest(
                        node_id="BORE-01",
                        water_level_pct=50.0,
                        rainfall="light",
                    ),
                    db=db,
                )
            self.assertEqual(bad_ctx.exception.status_code, 422)

            res1 = ingest_telemetry(
                payload=TelemetryIngestRequest(
                    node_id="DRAIN-01",
                    water_level_pct=90.0,
                    rainfall="heavy",
                ),
                db=db,
            )
            self.assertTrue(res1.stored)
            self.assertEqual(res1.status, "CRITICAL")
            self.assertGreaterEqual(len(res1.alerts_created), 1)

            res2 = ingest_telemetry(
                payload=TelemetryIngestRequest(
                    node_id="DRAIN-01",
                    water_level_pct=90.0,
                    rainfall="heavy",
                ),
                db=db,
            )
            self.assertEqual(res2.alerts_created, [])

            acked = acknowledge_alert(alert_id=res1.alerts_created[0].id, db=db)
            self.assertTrue(acked.acknowledged)
            self.assertIsNotNone(acked.acked_at)

    def test_04_wokwi_mqtt_listener_throttle_and_ingest(self) -> None:
        from app.mqtt_listener import WokwiMqttListener
        from app.routers.dashboard import get_dashboard

        listener = WokwiMqttListener(throttle_seconds=2.0)
        msg_payload = json.dumps(
            {
                "wifi": 1,
                "mqtt": 1,
                "water_cm": 68.5,
                "ror_cm_s": 0.4,
                "rain_pct": 35,
                "drain": "WARNING",
                "borewell": "UNSAFE",
            }
        ).encode("utf-8")

        fake_msg = SimpleNamespace(payload=msg_payload)
        # First message persists
        listener._on_message(None, None, fake_msg)  # type: ignore[arg-type]

        with self._session_local() as db:
            dash = get_dashboard(db=db)
            by_id = {n.id: n for n in dash.nodes}
            self.assertEqual(by_id["DRAIN-01"].latest.water_level_pct, 68.5)  # type: ignore[union-attr]
            self.assertEqual(by_id["DRAIN-01"].latest.rainfall, "light")  # type: ignore[union-attr]
            self.assertEqual(by_id["BORE-01"].status, "UNSAFE")

        # Immediate second message within 2s is throttled (ignored)
        second_msg = SimpleNamespace(
            payload=json.dumps(
                {
                    "wifi": 1,
                    "mqtt": 1,
                    "water_cm": 12.0,
                    "rain_pct": 0,
                    "borewell": "SECURE",
                }
            ).encode("utf-8")
        )
        listener._on_message(None, None, second_msg)  # type: ignore[arg-type]

        with self._session_local() as db:
            dash_after = get_dashboard(db=db)
            by_id_after = {n.id: n for n in dash_after.nodes}
            self.assertEqual(by_id_after["DRAIN-01"].latest.water_level_pct, 68.5)  # type: ignore[union-attr]


if __name__ == "__main__":
    unittest.main()
