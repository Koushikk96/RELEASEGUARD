# RELEASEGUARD

**Deploy with Confidence. Detect Risks Before Production.**

RELEASEGUARD is a full-stack enterprise SaaS platform built for engineering teams to evaluate deployment readiness, detect release risks deterministically before production, compare environment configurations safely without exposing secrets, track incidents, rehearse rollback simulations, and maintain an immutable audit trail.

### Problem Statement

Engineering teams frequently ship production regressions caused by preventable release issues: failing test suites, missing required environment variables, configuration drift between Staging and Production, unresolved critical incidents, and unverified rollback plans. RELEASEGUARD consolidates those signals into a single transparent, database-backed control plane with explainable 0–100 risk scoring — replacing ad-hoc spreadsheets and opaque guesses before releases reach Production.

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
├── docs/
│   └── screenshots/            # 11 genuine 1440×900 desktop screenshots from live Atlas app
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
# Run backend unit & Supertest integration tests (isolated mongodb-memory-server)
npm run test:server

# Run frontend Vitest + React Testing Library tests (jsdom)
npm run test:client

# Run all automated tests
npm test
```

### Verified Results

| Suite | Environment | Command | Result |
| --- | --- | --- | --- |
| Backend unit & integration | `mongodb-memory-server` (isolated) | `npm run test:server` | **3/3 files, 15/15 passed** (`5.24s`, rerun 2026-12-19) |
| Frontend components & pages | `jsdom` + React Testing Library | `npm run test:client` | **1/1 file, 10/10 passed** (`2.97s`, rerun 2026-12-19) |
| Production frontend build | Vite `6.4.6` | `npm run build` | **PASS** (`4.62s`, 2,093 modules → `client/dist/`) |
| Live MongoDB Atlas E2E verification | **Atlas `releaseguard`** (recorded separately) | Live script + `node index.js` | **37/37 passed** (verified 2026-12-19; not rerun during doc-only finalize so Atlas records remain untouched) |

Automated Vitest suites run against `mongodb-memory-server` / `jsdom` for deterministic isolation. Live **MongoDB Atlas (`releaseguard`)** connectivity, seed idempotency, unique indexes, RBAC, secret masking, and restart persistence are documented separately in [OVERNIGHT_REPORT.md](./OVERNIGHT_REPORT.md).

See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for full endpoint specifications and [DEVELOPMENT_LOG.md](./DEVELOPMENT_LOG.md) for implementation details, defects fixed, and verification records.

---

## Code0 Development Activities

> **Transparency note:** Raw Code0 session or prompt transcripts are not stored inside this repository. Rather than reconstructing or inventing prompt text, the five activities below document the actual AI-assisted engineering workflow evidenced by the repository source code, Git commits (`65aceee`, `3494196`, `79ead05`), automated test suites, screenshots, and recorded verification logs. AI-assisted implementation is clearly distinguished from independent verification executed in this environment.

### Activity 1 — MERN Architecture and Project Scaffolding
- **Objective:** Establish a maintainable, modular full-stack repository separated cleanly into `client/` and `server/` with reproducible configuration, linting-free ESM modules, and safe environment templates.
- **Work performed with Code0/AI assistance:** Scaffolded `server/src/` (`config`, `controllers`, `middleware`, `models`, `routes`, `services`, `validators`, `utils`, `tests`) and `client/src/` (`components/ui`, `components/auth`, `context`, `hooks`, `layouts`, `pages`, `services`, `utils`, `tests`), root convenience scripts in `package.json`, `.gitignore`, `.env.example`, `server/.env.example`, `client/.env.example`, `vite.config.js`, and `vitest.config.js`.
- **Important implementation decisions:** Used ESM (`"type": "module"`) across both packages for consistency with Vite/Vitest and Node 24; kept standalone `package.json` manifests inside `client/` and `server/`; selected Express 4 for mature compatibility with `helmet`, `cors`, `cookie-parser`, and `supertest`; pinned React 18.3.1 alongside Recharts 2.15.x to avoid peer conflicts; excluded `.env`, `node_modules/`, and `client/dist/` via `.gitignore`.
- **Independent verification performed:** Inspected installed toolchains (`node v24.19.0`, `npm 11.17.0`, `git 2.55.0`), verified package installations succeeded in both workspaces, ran `git check-ignore -v server/.env` and `git check-ignore -v .env`, and scanned all tracked files (`134` files).
- **Actual result and evidence:** Clean repository structure committed in `65aceee` with `0` forbidden tracked files (`node_modules/`, `dist/`, `.env`, `.log`, key/DB files) and `0` real secret hits.

### Activity 2 — Backend APIs, MongoDB Models, Authentication and RBAC
- **Objective:** Implement persistent Mongoose data models, secure authentication, role-based authorization, tenant isolation, strict deployment lifecycle enforcement, deterministic risk scoring, secret-safe environment comparison, incident tracking, rollback simulation, analytics aggregation, and immutable audit logging.
- **Work performed with Code0/AI assistance:** Authored 7 Mongoose models (`User`, `Project`, `Deployment`, `EnvironmentConfig`, `Incident`, `RollbackSimulation`, `AuditLog`), Zod validators, `auth.js`/`validate.js`/`errorHandler.js` middleware, domain services (`authService`, `projectService`, `deploymentService`, `riskEngine`, `environmentService`, `incidentService`, `rollbackService`, `dashboardService`, `auditService`, `seedService`), thin controllers, and REST route modules mounted under `/api`.
- **Important implementation decisions:** Stored passwords with `bcryptjs` and JWTs in HTTP-only cookies (plus `Bearer` header support) with `tokenVersion` revocation; prevented self-escalation to `Admin` after initial setup and protected the last active `Admin` (`409 LAST_ADMIN_PROTECTED`); enforced resource-level ownership/membership via `assertProjectAccess`; hashed secret environment variables using irreversible HMAC-SHA256 fingerprints compared via `crypto.timingSafeEqual`; enforced the strict deployment state machine (`Pending → Building → Testing → Staging → Production`; active → `Failed`); implemented deterministic 0–100 risk scoring without double-counting missing target-env keys as drift; marked all rollback records `isSimulation: true`; recursively redacted sensitive keys in `logger.js` and `auditService.js`.
- **Independent verification performed:** Audited every route file to confirm `router.use(authenticate)` coverage (only `/api/health`, `/auth/register`, `/auth/login`, `/auth/logout` are public/optional-auth); ran `NODE_ENV=production` fail-fast check (missing `JWT_SECRET`); probed Helmet headers, CORS `403`, malformed JSON `400`, and `404` responses; executed `41/41` live HTTP RBAC/isolation/secret-masking checks on the local dev stack.
- **Actual result and evidence:** Documented in [API_DOCUMENTATION.md](./API_DOCUMENTATION.md); `41/41` HTTP security checks passed and production headers (`nosniff`, `SAMEORIGIN`, `403 CORS_DENIED`) confirmed.

### Activity 3 — React Frontend, Responsive UI and API Integration
- **Objective:** Deliver a cohesive, responsive enterprise SaaS interface across all 9 navigation areas plus auth and detail views, fully wired to live REST endpoints with loading, empty, and error states.
- **Work performed with Code0/AI assistance:** Built `AuthLayout`, collapsible dark-slate `AppLayout` (mobile drawer, breadcrumbs, live alert popover, profile menu), 14 reusable UI components (`MetricCard`, `DataTable`, `StatusBadge`, `RiskBadge`, `LoadingSkeleton`, `EmptyState`, `ErrorState`, `ConfirmationDialog`, `ToastNotification`, `SearchInput`, `FilterBar`, `PageHeader`, `Modal`, `Pagination`), `AuthContext`, `ToastContext`, Axios client (`withCredentials: true`, centralized error handling), and all 14 pages (`Login`, `Register`, `Overview`, `Projects`, `ProjectDetail`, `Deployments`, `DeploymentDetail`, `RiskAssessment`, `Environments`, `Incidents`, `Rollbacks`, `AuditLogs`, `Settings`, `NotFound`).
- **Important implementation decisions:** Configured Tailwind CSS v4 via `@tailwindcss/vite`; kept every metric and Recharts series derived strictly from `/api/dashboard/summary` (rendering `EmptyState` for empty workspaces rather than hardcoded numbers); displayed prominent **Simulation Only** warnings on `RollbacksPage`; masked secrets in `EnvironmentsPage` (`Set` / `Missing`); hid write controls and Admin user management from `Viewer` users; added `2xl:table-cell` responsive column rules so Admin tables fit cleanly at `1280×720`.
- **Independent verification performed:** Ran static dead-UI scan across all 14 pages (`0` no-op handlers, `0` `TODO`/`FIXME`/mock placeholders, `0` `dangerouslySetInnerHTML`, `0` JWTs in `localStorage`); executed interactive browser QA across 10 end-to-end workflows at `1440×900`, `1280×720`, `768×1024`, and `390×844`; visually inspected 11 captured `1440×900` desktop screenshots saved under `docs/screenshots/`.
- **Actual result and evidence:** All 10 interactive workflows passed with `0` browser console errors; 11 genuine screenshots linked in the [Screenshots](#screenshots) gallery above (`79ead05`).

### Activity 4 — Automated Testing, Debugging and Defect Resolution
- **Objective:** Validate core business logic, API contracts, security restrictions, UI states, and production bundling, fixing every genuine defect uncovered by testing.
- **Work performed with Code0/AI assistance:** Wrote unit tests (`riskEngine.test.js`, `environmentCompare.test.js`), Supertest end-to-end integration tests (`api.integration.test.js`), and React Testing Library component/page tests (`components.test.jsx`). Fixed defects surfaced during testing and QA: dashboard `res.data` envelope mismatch, Mongoose `OverwriteModelError` in Vitest single-fork mode, CORS rejections returning `500` instead of `403 CORS_DENIED`, `getProjectDetail` stats capping at 20 preview items, missing last-Admin protection, malformed query ObjectId handling, missing `ResizeObserver` stub in `jsdom`, `RollbacksPage` stale-`deploymentId` `404` race condition when switching projects, and `ProjectsPage` ~45px Admin table overflow at `1280×720`.
- **Important implementation decisions:** Kept automated Vitest suites isolated on `mongodb-memory-server` / `jsdom` (distinct from live Atlas testing) so tests never mutate Atlas data; added `mongoose.models.<Name> || mongoose.model(...)` reuse guards across all 7 models; used `Deployment.countDocuments()`/`Incident.countDocuments()` for exact project stats; gated rollback preview fetches on verified project ownership.
- **Independent verification performed:** Executed `npm run test:server`, `npm run test:client`, `npm run build`, and targeted browser re-checks confirming `0` post-fix `/api/rollbacks/preview` `404`s across all 4 projects and `958px / 958px` table fit on `/projects` at `1280×720`.
- **Actual result and evidence:** Fresh rerun on 2026-12-19 passed `15/15` backend tests (`5.24s`), `10/10` frontend tests (`2.97s`), and Vite production build (`4.62s`, 2,093 modules).

### Activity 5 — MongoDB Atlas Integration, Security Verification and Final Submission Preparation
- **Objective:** Connect and verify persistence against live MongoDB Atlas (`releaseguard`), confirm seed idempotency and unique constraints, protect secrets, document the complete system, capture desktop screenshots, and publish cleanly to GitHub.
- **Work performed with Code0/AI assistance:** Created local `.gitignore`-protected `server/.env` with freshly generated `JWT_SECRET` and `SECRET_HASH_KEY`, stripped a duplicated `MONGODB_URI=` prefix, diagnosed why `ProTUN` (Proton VPN) timed out on port `27017` and why ISP CGNAT (`103.103.208.0/24`) triggered `TLSV1_ALERT_INTERNAL_ERROR` against single `/32` rules, captured 11 `1440×900` screenshots against live Atlas via headless Chrome CDP, and finalized `README.md`, `API_DOCUMENTATION.md`, `DEVELOPMENT_LOG.md`, and `OVERNIGHT_REPORT.md`.
- **Important implementation decisions:** Never substituted `mongodb-memory-server` for Atlas verification; redacted all URIs, credentials, and generated demo passwords from logs, reports, and Git; created temporary verification/snapshot records only with unique identifiers and cleaned them up back to exact demo seed counts; preserved Git history without force-pushing.
- **Independent verification performed:** Verified `TLSv1.3` across all 3 `Cluster0` shards; verified Mongoose connected to `releaseguard` (`READY_STATE: 1`); ran `npm run seed` twice for idempotency; tested duplicate email rejection (`11000`), bcrypt hashing, full API/RBAC/risk/masking/rollback/audit flow, and hard backend restart persistence (37 checks); ran tracked-file secret and exclusion scans; verified `git ls-remote origin refs/heads/main` matched local `HEAD`.
- **Actual result and evidence:** `37/37` live Atlas checks passed on 2026-12-19 (baseline restored: `User: 3, Project: 4, Deployment: 11, EnvironmentConfig: 23, Incident: 5, RollbackSimulation: 1, AuditLog: 4`); `server/.env` remains untracked; repository published publicly at `https://github.com/Koushikk96/RELEASEGUARD` (commits `65aceee`, `3494196`, `79ead05`).

---

## Security Measures

- **Password & Session Security:** `bcryptjs` password hashing (configurable rounds; default 12 in production), JWTs issued via HTTP-only cookies (`SameSite=lax`, `Secure` in production) with `Bearer` header support for API clients, and `tokenVersion` revocation on password rotation, role changes, or account deactivation.
- **Role-Based Access Control (RBAC) & Tenant Isolation:** Backend routes enforce `authenticate`, `requireRoles(...)`, and resource-level `assertProjectAccess(...)` checks (`Admin`, `Developer`, `Viewer`). Self-registration cannot escalate to `Admin` after initial setup, and the sole remaining active `Admin` cannot be demoted or deactivated (`409 LAST_ADMIN_PROTECTED`).
- **Zero-Exposure Secret Handling:** Environment keys marked secret are converted server-side to irreversible **HMAC-SHA256** fingerprints and compared with `crypto.timingSafeEqual`. Plaintext secrets and fingerprints are never persisted, logged, or returned in API responses.
- **Hardening & Input Validation:** Zod request validation, Helmet security headers (`nosniff`, `SAMEORIGIN`), strict CORS origin allowlisting (`403 CORS_DENIED` in production), rate limiting on authentication endpoints, NoSQL operator key stripping (`$`/`.`), MongoDB ObjectId validation, recursive secret redaction in audit logs and structured server logs, and production fail-fast startup when `JWT_SECRET`, `SECRET_HASH_KEY`, or `MONGODB_URI` is missing.

---

## Demo Account Readiness

The seeded Atlas `releaseguard` database contains one account per role (`admin@releaseguard.local`, `developer@releaseguard.local`, `viewer@releaseguard.local`). For security, `npm run seed` generates random one-time passwords when `SEED_*_PASSWORD` variables are unset and never stores credentials in Git or docs.

To create known local demo credentials safely:
1. Set your chosen passwords locally in `server/.env`:
   ```env
   SEED_ADMIN_PASSWORD=<your-local-admin-password>
   SEED_DEV_PASSWORD=<your-local-dev-password>
   SEED_VIEWER_PASSWORD=<your-local-viewer-password>
   ```
2. Run `npm --prefix server run seed -- --reset` to reset the demo dataset with those passwords.
3. Alternatively, register a fresh account directly on `/register` (note: the first user on an empty database becomes `Admin`; subsequent self-registrations can select `Developer` or `Viewer`).

> **Rollback Disclaimer:** Rollback features are explicitly labelled **Simulation Only** (`isSimulation: true`). RELEASEGUARD never connects to or mutates live cloud infrastructure, servers, containers, or DNS routes.

---

## Screenshots

All screenshots below were captured at `1440×900` directly from the live running RELEASEGUARD application connected to **MongoDB Atlas (`releaseguard`)**.

### Sign-In & Overview Dashboard
| Login Page | Overview Dashboard (Live KPIs & Charts) |
| --- | --- |
| ![Login Page](./docs/screenshots/01-login.png) | ![Overview Dashboard](./docs/screenshots/02-dashboard.png) |

### Projects & Details
| Projects Directory | Project Details & Team Access |
| --- | --- |
| ![Projects Page](./docs/screenshots/03-projects.png) | ![Project Details](./docs/screenshots/04-project-details.png) |

### Deployment Lifecycle & Explainable Risk Engine
| Deployment Detail, Pipeline & Risk Breakdown | Dedicated Risk Assessment & What-If Calculator |
| --- | --- |
| ![Deployment Details and Risk](./docs/screenshots/05-deployment-risk.png) | ![Risk Assessment Page](./docs/screenshots/05b-risk-assessment.png) |

### Secret-Safe Environments & Incident Management
| Environment Comparison (Masked Secrets) | Incident Management |
| --- | --- |
| ![Environment Comparison](./docs/screenshots/06-environments.png) | ![Incident Management](./docs/screenshots/07-incidents.png) |

### Rollback Simulation, Audit Logs & Admin Access
| Rollback Simulation (Simulation Only) | Immutable Audit Logs |
| --- | --- |
| ![Rollback Simulation](./docs/screenshots/08-rollbacks.png) | ![Audit Logs](./docs/screenshots/09-audit-logs.png) |

| Admin User & Role Management |
| --- |
| ![Admin User Management](./docs/screenshots/10-admin-users.png) |

---

## Known Limitations & Verification Notes

- **Database verification split:** Automated Vitest unit & integration tests (`npm test`) run cleanly against `mongodb-memory-server` for isolation. **Live MongoDB Atlas (`releaseguard` on `Cluster0`) was separately verified end-to-end** on 2026-12-19 across all 3 shards (`TLSv1.3`), double-seed idempotency, unique indexes, auth/RBAC/tenant isolation, CRUD, risk engine, secret masking, rollback simulation, audit redaction, and backend restart persistence (see `OVERNIGHT_REPORT.md`).
- **Demo accounts:** Seeding creates `admin@releaseguard.local`, `developer@releaseguard.local`, and `viewer@releaseguard.local`. When `SEED_*_PASSWORD` variables are not set, `npm run seed` generates random one-time passwords printed only once to the terminal (never stored in Git or docs). To set your own demo passwords locally, configure `SEED_ADMIN_PASSWORD`, `SEED_DEV_PASSWORD`, and `SEED_VIEWER_PASSWORD` in `server/.env` and run `npm --prefix server run seed -- --reset`.
- **Network / CGNAT note for Atlas:** If your ISP or campus network uses Carrier-Grade NAT with rotating public IPv4 addresses, allowlisting a single `/32` IP in Atlas may fail with `TLSV1_ALERT_INTERNAL_ERROR`; allowlist the narrowest matching CIDR subnet (e.g., `/24`) and disable VPN tunnels that drop port `27017` payload traffic.
- **Rollback simulation only:** By design, RELEASEGUARD never connects to or mutates real cloud infrastructure, Kubernetes clusters, or DNS routes.
- **Secret fingerprinting:** Secrets are hashed with HMAC-SHA256 for safe drift comparison and cannot be retrieved in plaintext. Rotating `SECRET_HASH_KEY` requires re-entering secret values so fingerprints stay comparable.
- **Node/npm notice:** `npm install` reports a deprecation notice from `recharts@2.15.x` recommending Recharts v3 (kept on v2.15 for React 18 compatibility).
