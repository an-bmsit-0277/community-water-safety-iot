"""Built-in Wokwi ESP32 MQTT background listener daemon for JalRaksha."""

from __future__ import annotations

import json
import logging
import os
import threading
import time
from typing import Any

import paho.mqtt.client as mqtt

from app.database import SessionLocal
from app.ingestion import ingest_telemetry_record
from app.schemas import RainfallLiteral, TelemetryIngestRequest

logger = logging.getLogger("jalraksha.mqtt")

DEFAULT_BROKER: str = os.getenv("MQTT_BROKER", "broker.hivemq.com")
DEFAULT_PORT: int = int(os.getenv("MQTT_PORT", "1883"))
DEFAULT_TOPIC: str = os.getenv("MQTT_TOPIC", "bmsit/1bsop308/wokwi/telemetry")
DEFAULT_THROTTLE_SECONDS: float = float(os.getenv("MQTT_THROTTLE_SECONDS", "2.0"))


def map_rain_pct(rain_pct: float) -> RainfallLiteral:
    """Convert Wokwi rain sensor percentage (0-100) into JalRaksha rainfall enum."""
    if rain_pct >= 60.0:
        return "heavy"
    if rain_pct >= 20.0:
        return "light"
    return "none"


def parse_wokwi_payload(
    raw_payload: bytes | str,
) -> tuple[TelemetryIngestRequest, TelemetryIngestRequest] | None:
    """Parse Wokwi JSON telemetry into DRAIN-01 and BORE-01 ingestion requests.

    Expected payload example:
    {"wifi":1,"mqtt":1,"water_cm":45.2,"ror_cm_s":1.20,"rain_pct":65,"drain":"NORMAL","borewell":"SECURE"}
    """
    try:
        text = (
            raw_payload.decode("utf-8")
            if isinstance(raw_payload, bytes)
            else raw_payload
        )
        data: Any = json.loads(text)
        if not isinstance(data, dict):
            return None

        water_cm = float(data.get("water_cm", 0.0))
        water_level_pct = round(max(0.0, min(100.0, water_cm)), 2)

        rain_pct = float(data.get("rain_pct", 0.0))
        rainfall = map_rain_pct(rain_pct)

        borewell_state = str(data.get("borewell", "SECURE")).strip().upper()
        cover_open = borewell_state == "UNSAFE"

        drain_req = TelemetryIngestRequest(
            node_id="DRAIN-01",
            water_level_pct=water_level_pct,
            rainfall=rainfall,
        )
        bore_req = TelemetryIngestRequest(
            node_id="BORE-01",
            cover_open=cover_open,
        )
        return drain_req, bore_req
    except (ValueError, TypeError, UnicodeDecodeError) as exc:
        logger.warning("Ignoring malformed Wokwi MQTT payload: %s", exc)
        return None


class WokwiMqttListener:
    """Daemon thread subscribing to HiveMQ Wokwi telemetry with DB write throttling."""

    def __init__(
        self,
        broker: str = DEFAULT_BROKER,
        port: int = DEFAULT_PORT,
        topic: str = DEFAULT_TOPIC,
        throttle_seconds: float = DEFAULT_THROTTLE_SECONDS,
    ) -> None:
        self.broker = broker
        self.port = port
        self.topic = topic
        self.throttle_seconds = throttle_seconds

        self._stop_event = threading.Event()
        self._write_lock = threading.Lock()
        self._last_write_monotonic: float = 0.0
        self._thread: threading.Thread | None = None
        self._client: mqtt.Client | None = None

    def _create_client(self) -> mqtt.Client:
        if hasattr(mqtt, "CallbackAPIVersion"):
            client = mqtt.Client(callback_api_version=mqtt.CallbackAPIVersion.VERSION2)
        else:
            client = mqtt.Client()

        client.on_connect = self._on_connect
        client.on_message = self._on_message
        client.on_disconnect = self._on_disconnect
        client.reconnect_delay_set(min_delay=2, max_delay=30)
        return client

    def _on_connect(
        self,
        client: mqtt.Client,
        _userdata: Any,
        _flags: Any,
        reason_code: Any,
        _properties: Any = None,
    ) -> None:
        if reason_code == 0 or str(reason_code) == "Success":
            logger.info(
                "Connected to MQTT broker %s:%s; subscribing to '%s'",
                self.broker,
                self.port,
                self.topic,
            )
            client.subscribe(self.topic)
        else:
            logger.warning("MQTT broker connection returned code: %s", reason_code)

    def _on_disconnect(
        self,
        _client: mqtt.Client,
        _userdata: Any,
        *_args: Any,
    ) -> None:
        if not self._stop_event.is_set():
            logger.warning("Disconnected from MQTT broker; will auto-reconnect.")

    def _on_message(
        self,
        _client: mqtt.Client,
        _userdata: Any,
        msg: mqtt.MQTTMessage,
    ) -> None:
        now_mono = time.monotonic()
        with self._write_lock:
            if (now_mono - self._last_write_monotonic) < self.throttle_seconds:
                return
            self._last_write_monotonic = now_mono

        parsed = parse_wokwi_payload(msg.payload)
        if parsed is None:
            return

        drain_req, bore_req = parsed
        try:
            with SessionLocal() as db:
                drain_res = ingest_telemetry_record(db, drain_req)
                bore_res = ingest_telemetry_record(db, bore_req)
            logger.debug(
                "Ingested Wokwi MQTT packet: DRAIN-01=%s (ror=%s), BORE-01=%s",
                drain_res.status,
                drain_res.rate_of_rise,
                bore_res.status,
            )
        except Exception as exc:  # noqa: BLE001
            logger.warning("Failed to persist Wokwi MQTT telemetry: %s", exc)

    def _run_loop(self) -> None:
        retry_delay = 5.0
        while not self._stop_event.is_set():
            try:
                client = self._create_client()
                self._client = client
                client.connect(self.broker, self.port, keepalive=60)
                client.loop_forever()
            except Exception as exc:  # noqa: BLE001
                logger.warning(
                    "Wokwi MQTT listener unavailable (%s:%s): %s. Retrying in %.0fs.",
                    self.broker,
                    self.port,
                    exc,
                    retry_delay,
                )
            if not self._stop_event.is_set():
                self._stop_event.wait(retry_delay)

    def start(self) -> None:
        if self._thread is not None and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = threading.Thread(
            target=self._run_loop,
            name="wokwi-mqtt-listener",
            daemon=True,
        )
        self._thread.start()
        logger.info(
            "Started Wokwi MQTT daemon thread targeting %s:%s (%s)",
            self.broker,
            self.port,
            self.topic,
        )

    def stop(self) -> None:
        self._stop_event.set()
        if self._client is not None:
            try:
                self._client.disconnect()
            except Exception as exc:  # noqa: BLE001
                logger.debug("Ignoring MQTT disconnect error during shutdown: %s", exc)
        if self._thread is not None and self._thread.is_alive():
            self._thread.join(timeout=2.0)


mqtt_listener = WokwiMqttListener()
