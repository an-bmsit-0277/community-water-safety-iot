"""FastAPI application entry point for JalRaksha (Render + Wokwi MQTT ready)."""

from __future__ import annotations

import logging
import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db
from app.mqtt_listener import mqtt_listener
from app.routers import alerts, dashboard, telemetry

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)


def _resolve_cors_origins() -> tuple[list[str], bool]:
    raw = os.getenv("CORS_ORIGINS", "").strip()
    if not raw or raw == "*":
        return ["*"], False

    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    if "*" in origins:
        return ["*"], False

    for local_origin in ("http://localhost:5173", "http://127.0.0.1:5173"):
        if local_origin not in origins:
            origins.append(local_origin)

    return origins, True


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    init_db()
    mqtt_enabled = os.getenv("MQTT_ENABLED", "true").strip().lower() not in {
        "0",
        "false",
        "no",
        "off",
    }
    if mqtt_enabled:
        mqtt_listener.start()
    try:
        yield
    finally:
        if mqtt_enabled:
            mqtt_listener.stop()


app = FastAPI(
    title="JalRaksha API",
    description="IoT Community Water Infrastructure Safety & Early Warning System",
    version="2.4.0",
    lifespan=lifespan,
)

cors_origins, allow_credentials = _resolve_cors_origins()
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(telemetry.router)
app.include_router(dashboard.router)
app.include_router(alerts.router)


@app.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}
