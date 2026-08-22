# CrowdSafe AI
### AI-Powered Crowd Monitoring, People Counting & Fall Detection System

CrowdSafe AI is an enterprise-grade AI video surveillance and Security Operations Center (SOC) platform designed for airports, transit hubs, shopping malls, and public facilities. It provides real-time person detection, multi-person tracking with persistent IDs, body pose keypoint estimation, temporal multi-frame fall detection, configurable sector crowd density analysis, safety risk assessment (`SAFE`, `WARNING`, `DANGER`), and real-time alert dispatching.

---

## System Architecture

```
                       +---------------------------------------+
                       | CCTV / RTSP / MP4 Stream / Test Video |
                       +-------------------+-------------------+
                                           |
                                           v
+---------------------------------------------------------------------------------+
|                            FASTAPI BACKEND (Python)                             |
|                                                                                 |
|  +---------------------------------------------------------------------------+  |
|  |                         Video Processing Pipeline                         |  |
|  |  +----------------+    +----------------+    +--------------------------+ |  |
|  |  | YOLOv8 Detector| -> | ByteTrack (IDs)| -> | YOLOv8-Pose (17 keypts)  | |  |
|  |  +----------------+    +----------------+    +--------------------------+ |  |
|  |                                                           |               |  |
|  |                                                           v               |  |
|  |  +----------------+    +----------------+    +--------------------------+ |  |
|  |  |  Risk Engine   | <- |  Crowd Density | <- |  Temporal Fall Detector  | |  |
|  |  |  (SAFE/WARN/DNG|    |  (Zone A/B/C/D)|    |  (15-frame confirmation) | |  |
|  |  +----------------+    +----------------+    +--------------------------+ |  |
|  +---------------------------------------------------------------------------+  |
|                                         |                                       |
|               +-------------------------+-------------------------+             |
|               v                                                   v             |
|  +---------------------------+                      +-------------------------+ |
|  | PostgreSQL / SQLite DB    |                      | WebSocket Hub           | |
|  | (Events, Falls, Alerts)   |                      | (/ws/monitor)           | |
|  +---------------------------+                      +-------------------------+ |
+---------------------------------------------------------------------------------+
                                           |
                              WebSocket + REST APIs
                                           |
                                           v
+---------------------------------------------------------------------------------+
|                            NEXT.JS FRONTEND (React)                             |
|                                                                                 |
|  /dashboard        /live-monitoring    /people-tracking    /alerts              |
|  /analytics        /reports            /settings           /about               |
|                                                                                 |
|  +---------------------------------------------------------------------------+  |
|  | HTML5 Canvas Overlay Engine (BBoxes, Skeletons, IDs, Zones) + DEMO MODE   |  |
|  +---------------------------------------------------------------------------+  |
+---------------------------------------------------------------------------------+
```

---

## Tech Stack

- **Frontend**: Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide Icons, Recharts, HTML5 Canvas Overlay Engine, Web Audio API chime synthesis.
- **Backend**: Python 3.10+, FastAPI, Uvicorn, WebSockets, OpenCV, Ultralytics YOLOv8, ByteTrack, NumPy, Pydantic Settings.
- **Database**: SQLAlchemy supporting SQLite (out-of-the-box local zero-config default) and PostgreSQL for production.
- **AI Models**: `yolov8m.pt` (Person Detection), `yolov8m-pose.pt` (Pose Estimation), heuristic fall detector with automatic drop-in support for `models/best.pt`.

---

## Quick Start Guide

### 1. Frontend Setup & Launch

```bash
cd frontend
npm install
npm run dev
```

The SOC Dashboard is immediately live at: **http://localhost:3000**

> [!TIP]
> **Zero-Friction Demo Mode**: The frontend comes with a built-in interactive **DEMO MODE**. If the Python backend is not running, the dashboard seamlessly generates realistic simulated telemetry, crowd influx, and test fall events so you can test all features offline without GPU prerequisites.

---

### 2. Backend Setup & Launch

#### Windows (PowerShell):
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### Linux / macOS:
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Backend API Swagger Docs: **http://localhost:8000/docs**  
Live WebSocket Hub: **ws://localhost:8000/ws/monitor**

---

### 3. Docker Compose Deployment (Production)

To run the entire full-stack application (Next.js + FastAPI + PostgreSQL) with a single command:

```bash
docker-compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:8000
- Postgres: localhost:5432

---

## Features & Pages

| Route | Page | Description |
|---|---|---|
| `/dashboard` | **Master SOC Command Center** | Real-time CCTV canvas, Threat status banner (`SAFE`/`WARNING`/`DANGER`), 4 Sector cards, KPI metrics, Live incident feed, Recharts real-time influx chart. |
| `/live-monitoring` | **Surveillance Hub** | Multi-camera switcher, overlay toggles (Boxes, Skeletons, IDs, Zones), snapshot capture, fullscreen, confidence slider, live incident stream. |
| `/people-tracking` | **Person Tracking Intelligence** | Table of active individuals with ByteTrack IDs, zone assignment, posture/state (`Walking`, `Standing`, `Fallen`), dwell timer, detection confidence, inspection modal. |
| `/alerts` | **Incident Management** | Incident triage with severity tabs (`Critical`, `High`, `Medium`, `Resolved`), snapshot previews, acknowledge and resolve workflows. |
| `/analytics` | **Crowd Intelligence** | Longitudinal analysis with Recharts: 24h/7d people timeline, alert distribution pie chart, fall vs crowd density correlation chart. |
| `/reports` | **Safety & Compliance Audit** | Generate Daily, Weekly, and Monthly compliance reports with executive summaries, zone breakdowns, and instant **Export to CSV** or Print/PDF. |
| `/settings` | **System & AI Settings** | Configure confidence sliders, fall confirmation window (default: 15 frames), zone danger/warning capacities, alert sirens, and camera stream URLs. |
| `/about` | **AI Architecture & Disclosure** | Detailed pipeline explanation and upgrade instructions for custom-trained `best.pt` weights. |

---

## Integrating Custom-Trained Colab Weights

When you train a custom fall detection model in Google Colab:
1. Export your trained model weights as `best.pt`.
2. Place the file inside the `backend/models/` folder (`backend/models/best.pt`).
3. The `FallDetector` class in `backend/app/ai/fall_detection.py` will automatically detect and load `best.pt` on startup.

---

## REST API Overview

- `GET /api/cameras` - List all connected cameras
- `POST /api/cameras` - Register a new camera feed
- `GET /api/monitoring/status` - Live pipeline operational status
- `GET /api/alerts` - Query incidents with severity and status filters
- `POST /api/alerts/{id}/acknowledge` - Acknowledge active incident
- `POST /api/alerts/{id}/resolve` - Mark incident as resolved
- `GET /api/analytics/overview` - Aggregate safety KPIs
- `GET /api/analytics/people` - Time-series crowd density data
- `POST /api/reports/generate` - Generate safety audit report
- `GET /api/reports/{id}/export/csv` - Download report CSV
- `WS /ws/monitor` - Bidirectional WebSocket stream for frame telemetry and alerts
