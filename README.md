# JalRaksha — Community Water Infrastructure Safety & Early Warning System

**BMSIT&M Societal Project — Course Code `1BSOP308`**  
**Deployment Pilot:** Ward 5, Yelahanka, Bengaluru (`13.134° N, 77.568° E`)

JalRaksha is an end-to-end IoT monitoring and early-warning platform built to prevent urban storm-drain flash flooding (`DRAIN-01`) and open-borewell safety/contamination incidents (`BORE-01`) using ultrasonic water-level telemetry, rate-of-rise ($\Delta h / \Delta t$) surge classification, magnetic reed-switch tamper alerts, and dark geospatial GIS mapping.

---

## Live Deployments

| Component | Live URL | Hosting |
| :--- | :--- | :--- |
| **Frontend Command Center** | https://jalraksha-sigma.vercel.app | Vercel (`frontend/` on `main`) |
| **FastAPI Backend & OpenAPI** | https://jalraksha-backend-qnlr.onrender.com (Swagger: `/docs`) | Render Free Tier — Singapore (`jalraksha-backend/`) |
| **Wokwi ESP32 Simulation** | https://wokwi.com/projects/484036725872063489 | Wokwi Cloud (external hardware simulation) |

*(Note: Local `simulator/` contains no hardware source files; ESP32 firmware runs on the external Wokwi project above and streams telemetry live over MQTT.)*

---

## System Architecture & MQTT Communication Flow

```text
┌─────────────────────────────────────┐
│  Wokwi ESP32 Simulation             │  Ultrasonic Depth + Rain Gauge (DRAIN-01)
│  wokwi.com/projects/484036725872063489 │  Magnetic Reed Switch (BORE-01)
└──────────────────┬──────────────────┘
                   │ MQTT Publish (JSON)
                   │ broker.hivemq.com:1883
                   │ topic: bmsit/1bsop308/wokwi/telemetry
                   ▼
┌─────────────────────────────────────┐
│  FastAPI Backend on Render          │  jalraksha-backend/
│  • Built-in paho-mqtt daemon thread │  (2.0s DB write throttle, auto-reconnect)
│  • Shared ingestion + Δh/Δt engine  │◄──────► Managed PostgreSQL on Render
│  • Alert deduplication + REST API   │  SQLAlchemy 2.0 (`jalraksha-db`)
└──────────────────┬──────────────────┘
                   │ HTTPS JSON (3s live polling + Simulator POST)
                   ▼
┌─────────────────────────────────────┐
│  React Command Center on Vercel     │  frontend/
│  • Spatial Landing Page (/)         │  • Recharts Hydrograph (60% / 85% lines)
│  • Mission Control (/dashboard)     │  • Dark Leaflet GIS Map (MapTiler / CartoDB)
│  • Floating ESP32 Simulator Drawer  │  • Alert Feed with One-Click Acknowledge
└─────────────────────────────────────┘
```

### MQTT Payload Mapping (`app/mqtt_listener.py`)
- **Broker:** `broker.hivemq.com:1883`
- **Topic:** `bmsit/1bsop308/wokwi/telemetry`
- **Write Throttle:** At most 1 database write every `2.0` seconds (`MQTT_THROTTLE_SECONDS`) to protect database quota.
- **Mapping:** `water_cm` (clamped `0–100`) → `DRAIN-01.water_level_pct`; `rain_pct` (`>=60` → `"heavy"`, `>=20` → `"light"`, else `"none"`) → `DRAIN-01.rainfall`; `borewell == "UNSAFE"` → `BORE-01.cover_open = true`.
- **Shared Pipeline:** Both MQTT packets and `POST /api/v1/telemetry` execute the exact same `ingest_telemetry_record()` classification and `(node_id, kind)` unacknowledged alert deduplication logic.

### Monitored Nodes & Classification Thresholds

| Node ID | Type | Coordinates (Ward 5, Yelahanka) | Classification Rules |
| :--- | :--- | :--- | :--- |
| `DRAIN-01` | `drainage` | `13.1335, 77.5674` | `CRITICAL`: `water_level_pct >= 85` OR (`rainfall == "heavy"` AND `rate_of_rise >= 5.0 %/min`)<br>`WARNING`: `water_level_pct >= 60` OR `rate_of_rise >= 5.0 %/min`<br>`NORMAL`: otherwise |
| `BORE-01` | `borewell` | `13.1352, 77.5691` | `UNSAFE`: `cover_open == true` (magnetic reed switch open)<br>`SECURE`: `cover_open == false` |

---

## Tech Stack & Installed Versions

### Frontend (`frontend/package.json`)
- **React:** `^19.3.1` (`react`, `react-dom`)
- **TypeScript:** `~7.0.2`
- **Vite:** `^8.3.6` (`@vitejs/plugin-react ^6.1.2`)
- **Tailwind CSS:** `^3.4.19` (`postcss ^8.5.33`, `autoprefixer ^10.7.0`)
- **Charts & Maps:** `recharts ^3.11.1`, `leaflet ^1.9.4`, `react-leaflet ^5.0.0`
- **Icons & Linting:** `lucide-react ^1.78.0`, `oxlint ^1.90.0`

### Backend (`jalraksha-backend/requirements.txt`)
- **Python:** `3.11.11` (Render production runtime; compatible with Python `3.11+`)
- **FastAPI:** `>=0.115.0,<1.0.0`
- **Uvicorn:** `uvicorn[standard]>=0.32.0,<1.0.0`
- **SQLAlchemy:** `>=2.0.36,<3.0.0`
- **Pydantic:** `>=2.10.0,<3.0.0`
- **Database Driver:** `psycopg2-binary>=2.9.10,<3.0.0`
- **MQTT & Env:** `paho-mqtt>=2.1.0,<3.0.0`, `python-dotenv>=1.0.1,<2.0.0`

---

## Project Structure

```text
community-water-safety-iot/
├── DESIGN_TOKENS.md             # UI design tokens reference
├── README.md
├── frontend/                    # React + Vite + TypeScript + Tailwind v3 (Vercel)
│   ├── src/
│   │   ├── App.tsx              # URL-synced routing (/ and /dashboard)
│   │   ├── main.tsx             # React entry + Leaflet CSS bundle
│   │   ├── index.css            # Glassmorphism utilities & dark Leaflet styles
│   │   ├── lib/api.ts           # Typed FastAPI HTTP client
│   │   ├── hooks/useDashboardData.ts  # 3s polling + optimistic alert ack
│   │   ├── pages/LandingPage.tsx      # Spatial hydrodynamic hero landing page
│   │   ├── components/          # HeroKpiStrip, DrainageChart, BorewellSafetyCard,
│   │   │                        # YelahankaGisMap, AlertFeed, SimulatorDrawer,
│   │   │                        # HydroWaveCanvas, MagneticButton, Sidebar, TopBar
│   │   ├── constants/navigation.ts
│   │   ├── types/telemetry.ts
│   │   └── utils/formatters.ts
│   ├── vercel.json              # SPA rewrites (/(.*) -> /index.html)
│   ├── tailwind.config.js
│   ├── vite.config.ts
│   ├── package.json
│   └── .env.example
├── jalraksha-backend/           # FastAPI + SQLAlchemy 2.0 + MQTT daemon (Render)
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, lifespan, GET /health
│   │   ├── database.py          # SQLAlchemy 2.0 engine & session factory
│   │   ├── models.py            # nodes, telemetry, alerts ORM tables
│   │   ├── schemas.py           # Pydantic v2 schemas
│   │   ├── classification.py    # Pure Δh/Δt and threshold classifier
│   │   ├── ingestion.py         # Shared HTTP & MQTT ingestion + dedupe
│   │   ├── mqtt_listener.py     # HiveMQ daemon thread with 2.0s throttle
│   │   ├── seed.py              # Idempotent 48h demo dataset generator
│   │   └── routers/             # telemetry.py, dashboard.py, alerts.py
│   ├── tests/                   # Unit & integration tests (isolated SQLite)
│   ├── requirements.txt
│   ├── render.yaml              # Render Blueprint (free tier, Singapore)
│   ├── Procfile
│   └── .env.example
└── simulator/                   # Placeholder (ESP32 simulation hosted on Wokwi)
```

---

## REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Render health check returning `{"status": "ok"}`. |
| `GET` | `/docs` | Interactive Swagger / OpenAPI schema. |
| `POST` | `/api/v1/telemetry` | Ingest a drainage (`water_level_pct`, `rainfall`) or borewell (`cover_open`) reading, compute `rate_of_rise`, classify status, and create deduplicated alerts. |
| `GET` | `/api/v1/dashboard` | Returns `{ nodes, active_alerts, recent_alerts }` with live latest readings and statuses. |
| `GET` | `/api/v1/nodes/{node_id}/telemetry?limit=100` | Returns newest-first telemetry history (`limit` up to `2000`). |
| `GET` | `/api/v1/alerts?acked=false` | Lists alerts newest-first with optional `acked` boolean filter. |
| `POST` | `/api/v1/alerts/{alert_id}/ack` | Marks an alert acknowledged with UTC `acked_at` timestamp. |

---

## Environment Variables

### Backend (`jalraksha-backend/.env` locally / Render Dashboard in production)

| Variable | Required | Production / Default Value | Description |
| :--- | :---: | :--- | :--- |
| `DATABASE_URL` | **Yes** | Managed `jalraksha-db` connection string on Render | PostgreSQL URL (`postgresql+psycopg2://...` or `postgresql://...`). Never commit `.env`. |
| `CORS_ORIGINS` | Optional | `https://jalraksha-sigma.vercel.app` (defaults to `*` if unset) | Allowed origins; local `http://localhost:5173` and `http://127.0.0.1:5173` are preserved automatically. |
| `MQTT_ENABLED` | Optional | `true` | Starts/stops the built-in Wokwi MQTT daemon in FastAPI lifespan. |
| `MQTT_BROKER` | Optional | `broker.hivemq.com` | MQTT broker hostname. |
| `MQTT_PORT` | Optional | `1883` | MQTT TCP port. |
| `MQTT_TOPIC` | Optional | `bmsit/1bsop308/wokwi/telemetry` | Wokwi telemetry subscription topic. |
| `MQTT_THROTTLE_SECONDS` | Optional | `2.0` | Minimum seconds between MQTT database writes. |

### Frontend (`frontend/.env` locally / Vercel Project Settings in production)

| Variable | Required | Production / Default Value | Description |
| :--- | :---: | :--- | :--- |
| `VITE_API_BASE_URL` | **Yes** | `https://jalraksha-backend-qnlr.onrender.com` (local fallback: `http://127.0.0.1:8000`) | Public HTTPS base URL of the Render FastAPI backend (no trailing slash). |
| `VITE_MAPTILER_API_KEY` | Optional | Set securely in Vercel & local `.env` | Enables MapTiler `dataviz-dark` tiles; automatically falls back to CartoDB Dark Matter if unset. |

---

## Local Installation & Testing

### Backend
```bash
cd jalraksha-backend
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS / Linux:      source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Configure a local or dev PostgreSQL DATABASE_URL
python -m app.seed     # Local / empty dev DB ONLY
uvicorn app.main:app --reload
```

Run isolated backend tests (uses a temporary SQLite DB — never touches production PostgreSQL):
```bash
cd jalraksha-backend
python -m unittest discover -s tests -v
```

### Frontend
```bash
cd frontend
cp .env.example .env   # Optionally add VITE_MAPTILER_API_KEY
npm ci
npm run dev            # http://localhost:5173/
npm run build          # Production TypeScript + Vite build
npm run lint           # oxlint check
```

---

## Deployment Instructions (Render & Vercel)

### Backend on Render (`jalraksha-backend/render.yaml`)
- **Service:** `jalraksha-backend` (`type: web`, `runtime: python`, `plan: free`, `region: singapore`)
- **Branch:** `main` (deployment Blueprint history preserved on `deploy/jalraksha-render`)
- **Root Directory:** `jalraksha-backend`
- **Build Command:** `pip install -r requirements.txt`
- **Health Check Path:** `/health`
- **Managed Database:** Linked via `fromDatabase: { name: jalraksha-db, property: connectionString }`

### Frontend on Vercel (`frontend/vercel.json`)
- **Framework Preset:** `Vite`
- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Client-Side Routing:** `frontend/vercel.json` rewrites `/(.*)` → `/index.html` so `/dashboard` loads cleanly without 404 errors.

---

## Database Initialization Precautions

> **Warning:** `jalraksha-backend/app/seed.py` deletes existing `alerts`, `telemetry`, and `nodes` rows before re-inserting the 48-hour demo dataset. **Never run `python -m app.seed` manually against a populated production database.**

To protect existing production data while still enabling one-click cold bootstrapping on a fresh database, `jalraksha-backend/render.yaml` inspects the database at startup and invokes `python -m app.seed` **only if `inspect(engine).get_table_names()` is empty**, then launches `uvicorn`. On every subsequent deployment with existing tables, seeding is skipped and all telemetry and alert records are preserved.

---

## Free-Tier Hosting Limitations
- **Render Free Web Service:** Spins down after ~15 minutes of inactivity; the first request after idle may experience a 30–60 second cold start before `GET /health` and `/api/v1/dashboard` respond.
- **Render Free PostgreSQL:** Subject to Render free-tier storage limits and retention policies; periodic backups or upgrades are recommended for long-term field deployments.
- **MQTT Persistence During Spin-Down:** While the Render free web service is asleep, the in-process `paho-mqtt` listener pauses until the service wakes on incoming HTTP traffic.
- **Public HiveMQ Broker:** `broker.hivemq.com` is an unauthenticated public broker suitable for academic prototypes (`1BSOP308`); production civic deployments should migrate to authenticated TLS MQTT (`8883`) with ACLs.
