# RELEASEGUARD

**Deploy with Confidence. Detect Risks Before Production.**

RELEASEGUARD is a full-stack enterprise SaaS platform for evaluating deployment readiness, detecting release risks deterministically before production, comparing environment configurations safely without exposing secrets, tracking incidents, rehearsing rollback simulations, and maintaining an immutable audit trail.

---

## Core Features

1. **Authentication & Role-Based Authorization (RBAC)**
   - User registration, login, logout, profile management, and password rotation.
   - Secure password hashing with `bcryptjs` and JWT authentication delivered via HTTP-only cookies (plus `Authorization: Bearer` header support for API clients).
   - Session revocation via `tokenVersion` on password change, role update, or account deactivation.
   - Roles: **Admin**, **Developer**, and **Viewer**, enforced on both backend routes and project ownership/membership checks.
2. **Project Management**
   - Full CRUD with MongoDB persistence, search, status filtering, pagination, repository links, technology stack tags, team member access control, and cascade deletion confirmation.
3. **Deployment Lifecycle Management**
   - Strict server-side state machine: `Pending → Building → Testing → Staging → Production` (with `Failed` allowed from any active stage).
   - Invalid transitions (such as skipping stages or mutating terminal deployments) are rejected with `409 Conflict`.
   - Full transition history, timestamps, structured build logs, test result metrics, and rollback plan notes.
4. **Deterministic Explainable Risk Engine**
   - Pure, unit-tested 0–100 scoring engine with zero randomness or fabricated AI scores:
     - Failed tests: **+25**
     - Missing required environment variables in target environment: **+20**
     - Unresolved critical incidents on the project: **+25**
     - Missing rollback plan: **+15**
     - Environment configuration inconsistency / drift: **+15**
   - Classifications: `LOW` (0–24, `READY`), `MEDIUM` (25–49, `CAUTION`), `HIGH` (50–74, `BLOCKED`), `CRITICAL` (75–100, `BLOCKED`).
   - Explains every contributing factor, displays passed checks, produces deduplicated actionable recommendations, and includes an interactive What-If calculator.
5. **Secret-Safe Environment Comparison**
   - Manage keys across `Development`, `Staging`, and `Production`.
   - Automatically detects missing required keys, sibling skew, and value drift.
   - Secret values are converted immediately to irreversible **HMAC-SHA256** fingerprints and compared server-side with `crypto.timingSafeEqual`. Plaintext secrets and fingerprints are never stored, returned, or logged.
6. **Incident Management**
   - Full CRUD linked to projects, deployments, and assigned users with severity (`Low`, `Medium`, `High`, `Critical`), status (`Open`, `Investigating`, `Resolved`, `Closed`), resolution notes, and automatic `resolvedAt` tracking.
   - Unresolved `Critical` incidents directly feed into live deployment risk scores.
7. **Rollback Simulation**
   - Clearly labeled **Simulation Only** (does not touch real production infrastructure).
   - Identifies the last successful `Production` deployment in the same environment, compares risk deltas, surfaces warnings, executes ordered dry-run verification steps, and persists history in MongoDB.
8. **Executive Analytics Dashboard**
   - 7 live KPI cards and 5 Recharts visualizations derived strictly from backend MongoDB records (with meaningful empty states for new workspaces).
   - Date range (`7d`, `30d`, `90d`, `all`) and project filters.
9. **Immutable Audit Logging**
   - Records registration, login/logout, profile/role/status changes, project CRUD, deployment creation/transitions, environment config updates, incident creation/resolution, and rollback simulations.
   - Recursive redaction prevents passwords, JWTs, or secret values from ever entering audit metadata.

---

## Technology Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS v4, React Router v6, Axios, Recharts, Lucide React
- **Backend:** Node.js (ESM), Express.js 4, Mongoose 8, MongoDB
- **Security & Validation:** JWT (`jsonwebtoken`), `bcryptjs`, HTTP-only cookies, Zod, Helmet, CORS, `express-rate-limit`, custom NoSQL operator sanitizer, centralized error handling
- **Testing:** Vitest, Supertest, React Testing Library, `jsdom`, `mongodb-memory-server`

---

## Architecture & Folder Structure

```text
RELEASEGUARD/
├── client/                     # React + Vite + Tailwind enterprise SaaS UI
│   ├── src/
│   │   ├── components/
│   │   │   ├── auth/           # ProtectedRoute
│   │   │   └── ui/             # MetricCard, DataTable, StatusBadge, RiskBadge, Modal, etc.
│   │   ├── context/            # AuthContext, ToastContext
│   │   ├── hooks/              # useDebounce
│   │   ├── layouts/            # AppLayout (collapsible sidebar + header), AuthLayout
│   │   ├── pages/              # Overview, Projects, Deployments, Risk, Envs, Incidents, Rollbacks, Audit, Settings
│   │   ├── services/           # Axios client & REST endpoint wrappers
│   │   ├── tests/              # Vitest + React Testing Library tests
│   │   └── utils/              # Formatting helpers & domain constants
│   ├── index.html
│   └── vite.config.js
├── server/                     # Node.js + Express + Mongoose REST API
│   ├── src/
│   │   ├── config/             # env.js, db.js
│   │   ├── controllers/        # Thin HTTP controllers
│   │   ├── middleware/         # auth, validate, errorHandler (with sanitization)
│   │   ├── models/             # User, Project, Deployment, EnvironmentConfig, Incident, RollbackSimulation, AuditLog
│   │   ├── routes/             # Express route modules
│   │   ├── services/           # Business logic, riskEngine, env comparison, seedService
│   │   ├── tests/              # Vitest unit & Supertest integration suites
│   │   ├── utils/              # ApiError, ApiResponse, asyncHandler, crypto, constants, logger
│   │   ├── app.js              # Express app factory
│   │   ├── seed.js             # Opt-in demo dataset CLI script
│   │   └── devMemory.js        # Dev-only server with ephemeral mongodb-memory-server
│   ├── index.js                # Production/standard server entrypoint
│   └── vitest.config.js
├── .env.example                # Documented environment variable reference
├── .gitignore
├── API_DOCUMENTATION.md        # Complete REST API reference
├── DEVELOPMENT_LOG.md          # Implementation phases, decisions & verification record
├── OVERNIGHT_REPORT.md         # Final audit, test results & submission checklist
├── package.json                # Root convenience scripts
└── README.md
```

---

## Installation & Setup

### Prerequisites
- Node.js >= 18 (verified on Node v24.19.0)
- npm >= 9
- MongoDB Atlas URI or local `mongod` instance (or use the dev-only in-memory mode below)

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Configure environment variables
Copy `.env.example` values into `server/.env` and `client/.env`:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Generate strong secrets for `server/.env`:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Key server variables:
| Variable | Description |
| --- | --- |
| `NODE_ENV` | `development` or `production` |
| `PORT` | API port (default `5000`) |
| `MONGODB_URI` | MongoDB Atlas or local connection string |
| `JWT_SECRET` | Strong random secret (min 16 chars; required in production) |
| `SECRET_HASH_KEY` | Separate HMAC-SHA256 secret key for secret fingerprinting |
| `CLIENT_URL` | Comma-separated allowed CORS origin(s), e.g. `http://localhost:5173` |
| `COOKIE_SECURE` | Set `true` behind HTTPS in production |
| `COOKIE_SAME_SITE` | `lax` (default for same-site/proxied setups) or `none` when frontend and backend are hosted on separate HTTPS origins |

> **Security note:** Never commit `.env` files or real credentials. In `NODE_ENV=production`, missing `JWT_SECRET`, `SECRET_HASH_KEY`, or `MONGODB_URI` causes startup to fail fast.

### 3. Database setup & optional demo seeding

**MongoDB Atlas (cloud):**
1. Create a cluster in MongoDB Atlas (M0 free tier works).
2. Under **Database Access**, create a database user with read/write permissions on the `releaseguard` database.
3. Under **Network Access**, allow your local IP (or your deployment host's egress IPs).
4. Copy the connection string into `server/.env` as `MONGODB_URI`:
   ```env
   MONGODB_URI=mongodb+srv://<username>:<url-encoded-password>@<cluster-host>/releaseguard?retryWrites=true&w=majority
   ```
   URL-encode special characters (`@`, `:`, `/`, `#`, `%`) in the password if present.
5. Verify connectivity and optionally seed demo data:
   ```bash
   npm run seed
   ```
   Pass `--reset` via `npm --prefix server run seed -- --reset` to replace existing collections. Demo passwords can be supplied through `SEED_ADMIN_PASSWORD`, `SEED_DEV_PASSWORD`, and `SEED_VIEWER_PASSWORD`, or random passwords will be generated and printed once in the terminal.

**Local MongoDB (`mongod`):**
Set `MONGODB_URI=mongodb://127.0.0.1:27017/releaseguard` in `server/.env`, then run `npm run seed` (optional) and `npm run dev:server`.

**Zero-install local evaluation (non-production only):**
If MongoDB is not installed locally, start the backend with an ephemeral in-memory MongoDB instance pre-seeded with demo data:
```bash
npm run dev:server:memory
```
*(Refuses to run when `NODE_ENV=production`.)*

---

## Development & Production Commands

```bash
# Start backend (requires MONGODB_URI in server/.env)
npm run dev:server

# Start backend with ephemeral in-memory MongoDB (dev only)
npm run dev:server:memory

# Start Vite frontend dev server (http://localhost:5173, proxies /api -> :5000)
npm run dev:client

# Build frontend production bundle (client/dist/)
npm run build
```

---

## Automated Testing

```bash
# Run backend unit & Supertest integration tests (uses mongodb-memory-server)
npm run test:server

# Run frontend Vitest + React Testing Library tests
npm run test:client

# Run all tests
npm test
```

See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for full endpoint specifications and [DEVELOPMENT_LOG.md](./DEVELOPMENT_LOG.md) for implementation details and verified test output.

---

## Screenshots

Visual screenshots can be added under `docs/screenshots/` after launching the app locally:
- *Overview Dashboard* — Executive KPI cards and Recharts analytics
- *Deployment Detail & Pipeline* — Lifecycle stepper, live risk meter, and build logs
- *Risk Assessment* — Deterministic factor breakdown and What-If calculator
- *Environment Comparison* — Secret-safe Development / Staging / Production matrix
- *Rollback Simulation* — Dry-run baseline preview and persisted simulation history

---

## Known Limitations & Verification Notes

- **Database verification split:** Automated Vitest unit & integration tests (`npm test`) run cleanly against `mongodb-memory-server` for isolation. **Live MongoDB Atlas (`releaseguard` on `Cluster0`) was separately verified end-to-end** on 2026-12-19 across all 3 shards (`TLSv1.3`), double-seed idempotency, unique indexes, auth/RBAC/tenant isolation, CRUD, risk engine, secret masking, rollback simulation, audit redaction, and backend restart persistence (see `OVERNIGHT_REPORT.md`).
- **Demo accounts:** Seeding creates `admin@releaseguard.local`, `developer@releaseguard.local`, and `viewer@releaseguard.local`. When `SEED_*_PASSWORD` variables are not set, `npm run seed` generates random one-time passwords printed only once to the terminal (never stored in Git or docs). To set your own demo passwords locally, configure `SEED_ADMIN_PASSWORD`, `SEED_DEV_PASSWORD`, and `SEED_VIEWER_PASSWORD` in `server/.env` and run `npm --prefix server run seed -- --reset`.
- **Network / CGNAT note for Atlas:** If your ISP or campus network uses Carrier-Grade NAT with rotating public IPv4 addresses, allowlisting a single `/32` IP in Atlas may fail with `TLSV1_ALERT_INTERNAL_ERROR`; allowlist the narrowest matching CIDR subnet (e.g., `/24`) and disable VPN tunnels that drop port `27017` payload traffic.
- **Rollback simulation only:** By design, RELEASEGUARD never connects to or mutates real cloud infrastructure, Kubernetes clusters, or DNS routes.
- **Secret fingerprinting:** Secrets are hashed with HMAC-SHA256 for safe drift comparison and cannot be retrieved in plaintext. Rotating `SECRET_HASH_KEY` requires re-entering secret values so fingerprints stay comparable.
- **Node/npm notice:** `npm install` reports a deprecation notice from `recharts@2.15.x` recommending Recharts v3 (kept on v2.15 for React 18 compatibility).
