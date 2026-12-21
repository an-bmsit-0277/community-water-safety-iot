# JalRaksha — Community Water Infrastructure Safety & Early Warning System

**BMSIT&M Societal Project — Course Code `1BSOP308`**  
**Deployment Pilot:** Ward 5, Yelahanka, Bengaluru (`13.134° N, 77.568° E`)

JalRaksha is an end-to-end IoT monitoring and early-warning platform designed to prevent urban storm-drain flash flooding and open-borewell safety tragedies using ultrasonic water-level telemetry, rate-of-rise ($\Delta h / \Delta t$) anomaly detection, magnetic reed-switch tamper alerts, and geospatial GIS mapping.

---

## System Architecture

```text
┌────────────────────────────┐
│  Wokwi ESP32 Simulation    │  Ultrasonic + Rain Gauge (DRAIN-01)
│  (Virtual Hardware Nodes)  │  Magnetic Reed Switch (BORE-01)
└─────────────┬──────────────┘
              │ MQTT Publish (JSON)
              │ topic: bmsit/1bsop308/wokwi/telemetry
              ▼
┌────────────────────────────┐
│   HiveMQ Public Broker     │  broker.hivemq.com:1883
└─────────────┬──────────────┘
              │ Built-in Daemon Thread (2.0s DB write throttle)
              ▼
┌────────────────────────────┐        ┌────────────────────────────┐
│  FastAPI Backend (Render)  │◄──────►│  Neon Cloud PostgreSQL     │
│  jalraksha-backend/        │  SQLA  │  nodes / telemetry / alerts│
│  • Classification Engine   │  2.0   └────────────────────────────┘
│  • Alert Deduplication     │
│  • REST API (/api/v1/*)    │
└─────────────┬──────────────┘
              │ HTTPS JSON (3s live polling + ESP32 Simulator POST)
              ▼
┌────────────────────────────┐
│  React Dashboard (Vercel)  │  frontend/ (Vite + React + TS + Tailwind v3)
│  • Spatial Landing Page    │  • Recharts Threshold Hydrograph (60% / 85%)
│  • Live Mission Control    │  • Dark Leaflet GIS Map (Yelahanka Ward 5)
│  • Virtual ESP32 Drawer    │  • Alert Feed with One-Click Acknowledge
└────────────────────────────┘
```

### Monitored Nodes & Thresholds

| Node ID | Type | Location (Yelahanka Ward 5) | Safety Classification Rules |
| :--- | :--- | :--- | :--- |
| `DRAIN-01` | `drainage` | Ward 5 Storm Drain (`13.1335, 77.5674`) | `CRITICAL`: `level >= 85%` OR (`rainfall == "heavy"` AND `rate_of_rise >= 5.0 %/min`)<br>`WARNING`: `level >= 60%` OR `rate_of_rise >= 5.0 %/min`<br>`NORMAL`: otherwise |
| `BORE-01` | `borewell` | Community Borewell #3 (`13.1352, 77.5691`) | `UNSAFE`: `cover_open == true` (magnetic reed switch broken)<br>`SECURE`: `cover_open == false` |

---

## Repository Structure

```text
community-water-safety-iot/
├── DESIGN_TOKENS.md          # Single source of truth for UI colors, fonts, motion
├── jalraksha-backend/        # FastAPI + SQLAlchemy 2.0 + Wokwi MQTT daemon (Render)
│   ├── app/
│   │   ├── main.py           # FastAPI entry point, CORS, lifespan + /health
│   │   ├── database.py       # Neon PostgreSQL engine & session factory
│   │   ├── models.py         # nodes, telemetry, alerts ORM tables
│   │   ├── schemas.py        # Pydantic v2 API contracts
│   │   ├── classification.py # Pure rate-of-rise & threshold engine
│   │   ├── ingestion.py      # Shared HTTP + MQTT ingestion & alert dedupe
│   │   ├── mqtt_listener.py  # HiveMQ daemon subscriber (2.0s write throttle)
│   │   ├── seed.py           # Idempotent 48-hour Yelahanka seed script
│   │   └── routers/          # telemetry.py, dashboard.py, alerts.py
│   ├── requirements.txt
│   ├── Procfile
│   ├── render.yaml
│   └── .env.example
└── frontend/                 # React + TypeScript + Vite + Tailwind v3 (Vercel)
    ├── src/
    ├── vercel.json           # SPA client-side route rewrites
    └── .env.example
```

---

## Cloud Deployment

### 1. Backend on Render (`jalraksha-backend`)

Create a new **Web Service** on [Render](https://render.com) connected to this repository (or deploy using `jalraksha-backend/render.yaml`):

| Setting | Value |
| :--- | :--- |
| **Service Type** | `Web Service` |
| **Environment / Runtime** | `Python 3` (`3.11+`) |
| **Root Directory** | `jalraksha-backend` |
| **Build Command** | `pip install -r requirements.txt` |
| **Start Command** | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| **Health Check Path** | `/health` |

#### Render Environment Variables

| Variable | Required | Example / Default | Description |
| :--- | :---: | :--- | :--- |
| `DATABASE_URL` | **Yes** | `postgresql+psycopg2://<user>:<pass>@<neon-host>/<db>?sslmode=require` | Neon Cloud PostgreSQL connection string (set securely in Render Dashboard — never commit secrets). |
| `CORS_ORIGINS` | Optional | `https://<your-app>.vercel.app` (defaults to `*` if unset) | Comma-separated allowed frontend origins; `http://localhost:5173` is automatically preserved. |
| `MQTT_ENABLED` | Optional | `true` | Enables the built-in Wokwi HiveMQ MQTT daemon thread in FastAPI lifespan. |
| `MQTT_BROKER` | Optional | `broker.hivemq.com` | MQTT broker hostname. |
| `MQTT_PORT` | Optional | `1883` | MQTT broker TCP port. |
| `MQTT_TOPIC` | Optional | `bmsit/1bsop308/wokwi/telemetry` | Wokwi ESP32 telemetry topic. |
| `MQTT_THROTTLE_SECONDS` | Optional | `2.0` | Minimum interval between MQTT database writes to protect Neon quota. |

After the first deploy (or locally against Neon), seed the 48-hour baseline dataset once:

```bash
cd jalraksha-backend
python -m app.seed
```

---

### 2. Frontend on Vercel (`frontend`)

Import this repository into [Vercel](https://vercel.com) with the following project settings:

| Setting | Value |
| :--- | :--- |
| **Framework Preset** | `Vite` |
| **Root Directory** | `frontend` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |

`frontend/vercel.json` is pre-configured with SPA rewrites (`/(.*) -> /index.html`) so direct navigation to `/dashboard` works without 404 errors.

#### Vercel Environment Variables

| Variable | Required | Value | Description |
| :--- | :---: | :--- | :--- |
| `VITE_API_BASE_URL` | **Yes** | `https://<your-render-service>.onrender.com` | Public HTTPS URL of the deployed Render FastAPI backend (no trailing slash). |

---

## Local Development

### Backend
```bash
cd jalraksha-backend
cp .env.example .env   # Add your Neon DATABASE_URL
pip install -r requirements.txt
python -m app.seed
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
cp .env.example .env   # Defaults to http://127.0.0.1:8000
npm install
npm run dev
```

Open `http://localhost:5173/` for the Spatial Landing Page and click **Launch Mission Control** to enter `/dashboard`.
