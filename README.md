# OpsPulse — Service Incident & Health Tracker

OpsPulse is a full-stack MERN (**MongoDB**, **Express.js**, **React.js**, **Node.js**) web application I built to help engineering teams track monitored services, triage operational incidents, log investigation updates, and measure resolution times (MTTR).

---

## Problem & Solution

Small engineering teams often handle production issues across chat messages and ad-hoc spreadsheets. When an outage happens, it quickly becomes unclear which services are degraded, who is investigating, what changed, and how long incidents take to resolve.

OpsPulse brings those workflows into one place:
- **Service Registry:** Register and manage monitored services with an owner team, criticality tier (`Tier 1 - Critical`, `Tier 2 - High`, `Tier 3 - Standard`), optional health endpoint URL, and current status.
- **Automatic Service Health Sync:** Declaring or updating an incident automatically updates the linked service's status based on the highest-severity active incident (`P1` → `Major Outage`, `P2` → `Partial Outage`, `P3`/`P4` → `Degraded`). Once all active incidents are resolved, the service returns to `Operational` (unless manually placed in `Maintenance`).
- **Incident Triage & Lifecycle:** Create incidents with sequential keys (`INC-1001`, `INC-1002`, ...), assign engineers, move through `Investigating` → `Identified` → `Monitoring` → `Resolved`, and document the root cause.
- **Timeline & Action Items:** Record timestamped investigation notes and manage postmortem follow-up checklists for each incident.
- **Operational Metrics & Filtering:** View live open incident counts, active `P1` count, operational service ratio, and average resolution time (MTTR), plus filter the queue by search query, status, severity, or service.

---

## Tech Stack

- **Database:** MongoDB 8, Mongoose 8
- **Backend:** Node.js 22, Express 4, Helmet, CORS, Morgan, dotenv
- **Frontend:** React 18, Vite 6, Fetch API, CSS
- **Testing:** `node --test` + Supertest (backend), Vitest + React Testing Library (frontend)

---

## Architecture

```text
React Frontend (Vite — http://localhost:5173)
   │  /api/* (proxied to port 5000 in dev)
   ▼
Express API (Node.js — http://localhost:5000)
   ├── /api/health
   ├── /api/services   ──► serviceController  ──► Service model
   ├── /api/incidents  ──► incidentController ──► Incident model + syncServiceHealth()
   └── Centralized error middleware (ValidationError, CastError, 11000, 404/409)
   │
   ▼
MongoDB (mongodb://127.0.0.1:27017/opspulse)
```

### Project Structure

```text
.
├── client/
│   ├── src/
│   │   ├── api/client.js                  # Fetch wrapper & error parser
│   │   ├── components/
│   │   │   ├── Badges.jsx                 # Severity & status badges
│   │   │   ├── IncidentDetailPanel.jsx    # Triage controls, timeline & checklist
│   │   │   ├── IncidentModal.jsx          # Declare incident modal
│   │   │   ├── KpiBar.jsx                 # Summary metrics bar
│   │   │   ├── ServiceBoard.jsx           # Service health cards
│   │   │   └── ServiceModal.jsx           # Create/edit service modal
│   │   ├── App.jsx
│   │   ├── App.test.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── vite.config.js
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/db.js                   # Mongoose connect/disconnect helpers
│   │   ├── controllers/
│   │   │   ├── incidentController.js
│   │   │   └── serviceController.js
│   │   ├── middleware/errorHandler.js     # Custom ApiError & Express error handler
│   │   ├── models/
│   │   │   ├── Incident.js
│   │   │   └── Service.js
│   │   ├── routes/
│   │   │   ├── incidentRoutes.js
│   │   │   └── serviceRoutes.js
│   │   ├── utils/serviceHealth.js         # Service status sync helper
│   │   ├── app.js                         # Express app factory
│   │   ├── seed.js                        # Sample data seeder
│   │   └── server.js                      # Server startup & graceful shutdown
│   ├── tests/api.test.js
│   ├── .env.example
│   └── package.json
├── docs/screenshots/
└── README.md
```

### API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | API and MongoDB connection health check |
| `GET` | `/api/services` | List all services with open incident counts |
| `POST` | `/api/services` | Register a new service |
| `PATCH` | `/api/services/:id` | Update service fields or status override |
| `DELETE` | `/api/services/:id` | Delete a service (`?force=true` cascades linked incidents) |
| `GET` | `/api/incidents` | List incidents with optional `status`, `severity`, `serviceId`, `search` filters |
| `GET` | `/api/incidents/stats` | Aggregated open/resolved counts, severity breakdown, and MTTR |
| `GET` | `/api/incidents/:id` | Get a single incident by ID |
| `POST` | `/api/incidents` | Create an incident and update service health |
| `PATCH` | `/api/incidents/:id` | Update triage details/status and resync service health |
| `POST` | `/api/incidents/:id/timeline` | Add a timeline update to an incident |
| `POST` | `/api/incidents/:id/action-items` | Add a follow-up action item |
| `PATCH` | `/api/incidents/:id/action-items/:itemId` | Toggle an action item's completed state |
| `DELETE` | `/api/incidents/:id` | Delete an incident and resync service health |

---

## Setup & Installation

### Prerequisites
- Node.js v18+
- npm v9+
- MongoDB running locally on port `27017` (or an Atlas URI)

### 1. Install Dependencies

```bash
cd server
npm install

cd ../client
npm install
```

### 2. Environment Variables

Create `server/.env` from `server/.env.example`:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/opspulse
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
```

### 3. Start MongoDB & Seed Sample Data

Make sure `mongod` is running locally, then populate the initial sample services and incidents:

```bash
cd server
npm run seed
```

---

## Running the Application

Start the backend and frontend in separate terminals from the project root:

**Backend (`http://localhost:5000`):**
```bash
cd server
npm run dev
```

**Frontend (`http://localhost:5173`):**
```bash
cd client
npm run dev
```

Open **http://localhost:5173** in your browser. In development, Vite forwards `/api/*` requests to `http://localhost:5000`.

---

## Screenshots

### Dashboard Overview
![OpsPulse Dashboard](docs/screenshots/dashboard.jpg)

### Incident Triage & Timeline Panel
![Incident Detail & Triage](docs/screenshots/incident-detail.jpg)

### Register New Service Modal
![Register New Service](docs/screenshots/register-service.jpg)

---

## Testing & Known Limitations

### Running Tests

```bash
# Backend integration tests (uses local MongoDB)
cd server
npm test

# Frontend unit/component tests and production build
cd client
npm test
npm run build
```

### Verified Test Coverage
- **Backend (`server/tests/api.test.js`):** `4/4` integration tests passing against MongoDB (`GET /api/health`, service validation and duplicate checks, full incident lifecycle with automatic service health sync and MTTR calculation, and `400`/`404`/`409` error handling).
- **Frontend (`client/src/App.test.jsx`):** `3/3` Vitest + React Testing Library tests passing (dashboard + detail panel interaction, Declare Incident modal, and status/severity filter query parameters), plus a clean `vite build`.
- **Seed & Live API Check:** Verified `npm run seed` (`4` services, `3` incidents) and live HTTP responses on `/api/health`, `/api/services`, `/api/incidents`, and `/api/incidents/stats`.

### Known Limitations
1. **No authentication / RBAC:** Focused on core incident and service workflows; engineer names are plain attribution strings rather than authenticated user accounts.
2. **Sequential `INC-xxxx` generation:** `Incident.js` determines the next key from the most recent document in `pre('save')`. Under heavy concurrent writes, an atomic counter collection would be needed to avoid key collisions.
3. **Single-client state refresh:** The UI refreshes data after each user action instead of streaming multi-user updates over WebSockets.

---

## AI Development Experience (Code0 VS Code Extension)

I used the **Code0 (Code-Zero) VS Code Extension** (`frigga.code0`) during development and review to inspect edge cases, trace state transitions, and expand frontend test coverage. For each task, I verified the output directly against the source code and test suites:

1. **Mongoose Schema & Key Generation Review**
   - **How Code0 helped:** Asked Code0 to review `server/src/models/Service.js` and `server/src/models/Incident.js` for index coverage, validation rules, and edge cases in `incidentKey` generation.
   - **What I verified:** Checked `Service.js` directly (confirming `slug` runs in a `pre('validate')` hook rather than `pre('save')`, as Code0 initially stated), confirmed the two compound indexes in `Incident.js`, and validated the concurrent-save race condition noted by Code0.
   - **Outcome:** Confirmed schema validations work as expected in `server/tests/api.test.js` and documented the sequential key limitation in the README.

2. **Service Health Sync Trace**
   - **How Code0 helped:** Used Code0 to trace `server/src/utils/serviceHealth.js` and `server/src/controllers/incidentController.js` when creating a `P1` incident, resolving it, or putting a service in `Maintenance` mode.
   - **What I verified:** Checked `SEVERITY_RANK` priority sorting, the early return when `service.status === 'Maintenance'`, and every `syncServiceHealth` call site across `createIncident`, `updateIncident`, `addTimelineEntry`, and `deleteIncident`. Also verified the full lifecycle in `api.test.js` (`Major Outage` → `Operational`).
   - **Outcome:** Confirmed status synchronization behaves reliably and understood that exiting `Maintenance` via `PATCH /api/services/:id` waits for the next incident update (or manual status selection) to re-sync.

3. **Backend Error Handling Audit**
   - **How Code0 helped:** Asked Code0 to audit `server/src/middleware/errorHandler.js` and `server/src/controllers/serviceController.js` for how `ValidationError`, `CastError`, duplicate keys (`11000`), and linked-incident deletions are handled.
   - **What I verified:** Cross-checked the `400` and `409` responses in `server/tests/api.test.js` and confirmed `client/src/api/client.js` reads `error.details` and handles the `409` delete conflict prompt cleanly in the UI.
   - **Outcome:** Verified consistent JSON error responses (`{ success: false, error: { message, details? } }`) across all routes.

4. **Frontend Filter Test Plan & Implementation**
   - **How Code0 helped:** Used Code0's plan-and-execute workflow on `client/src/App.jsx` and `client/src/App.test.jsx` to add a Vitest test verifying that changing the status and severity dropdowns triggers `/incidents` requests with `status=Investigating` and `severity=P1`.
   - **What I verified:** Reviewed the added test in `client/src/App.test.jsx` (confirming it excludes `/incidents/stats` calls and uses `waitFor` cleanly), then ran `npm test` and `npm run build` in `client/`.
   - **Outcome:** Added the test case with all `3/3` Vitest tests and the production build passing.
