# RELEASEGUARD — Overnight Completion Report

**Generated:** 2026-12-18 *(Historical snapshot updated through Section 13 on 2026-12-19)*  
**Workspace:** `D:\Projects\RELEASEGUARD`  
**Final Status:** Complete, verified against live MongoDB Atlas (`releaseguard`), 11 desktop screenshots captured, and published **PUBLIC** to `https://github.com/Koushikk96/RELEASEGUARD` (`main`). *(Sections 1–11 preserve the original 2026-12-18 overnight snapshot prior to GitHub publication and Atlas setup; see Section 13 for the final verified state.)*

> Note: The IDE's active workspace path `d:\Projects\Sentinel-AI` did not exist on disk. All project files were created strictly inside `D:\Projects\RELEASEGUARD`, which existed and was initially empty.

---

## 1. Features Implemented

| Module | Status | Details |
| --- | --- | --- |
| Authentication & RBAC | Complete | Registration, login, logout, `/api/auth/me`, profile edit, password rotation with `tokenVersion` session revocation, `bcryptjs`, HTTP-only JWT cookies + `Bearer` header support, Admin/Developer/Viewer roles, last-Admin protection, cross-user project isolation. |
| Security Hardening | Complete | Helmet, CORS returning `403 CORS_DENIED` on disallowed origins in production, auth rate limiting, Zod request validation, NoSQL operator key stripping, ObjectId validation, centralized error handler, fail-fast env check in `NODE_ENV=production`. |
| Project Management | Complete | Full CRUD, search, status filter, pagination, repo links, tech stack tags, member add/remove, cascade deletion with confirmation dialog, real `countDocuments()` stats on project detail view. |
| Deployment Lifecycle | Complete | Enforced state machine (`Pending → Building → Testing → Staging → Production`; active → `Failed`) returning `409` on invalid transitions, full transition history, structured build logs append, readiness editor, project/status/env filters. |
| Deterministic Risk Engine | Complete | Pure unit-tested 0–100 scoring (failed tests `+25`, missing required env vars `+20`, unresolved critical incidents `+25`, missing rollback plan `+15`, config drift/skew `+15`), clamped 0–100, deduplicated factors, no double-counting of missing required target-env keys, `LOW`/`MEDIUM`/`HIGH`/`CRITICAL`, `READY`/`CAUTION`/`BLOCKED`, recommendations, portfolio ranking, and interactive What-If calculator. |
| Environment Comparison | Complete | Development / Staging / Production config management and matrix diff (`MATCH`, `MISSING`, `DRIFT`). Secrets stored solely as irreversible HMAC-SHA256 fingerprints compared via `crypto.timingSafeEqual`; plaintext secrets and fingerprints are never stored, returned, or logged. |
| Incident Management | Complete | Full CRUD with severity/status/project/search filters, assignee selection, cross-project deployment link rejection, resolution notes, automatic `resolvedAt`, unresolved/critical counters, and live `+25` risk impact. |
| Rollback Simulation | Complete | Explicitly labeled **Simulation Only** (`isSimulation: true`); previews last successful `Production` baseline in same environment, calculates risk delta, records ordered verification steps, returns `409` if no prior baseline exists, persists simulation history in MongoDB. |
| Analytics Dashboard | Complete | 7 live DB-derived KPI cards, 5 Recharts visualizations (activity area chart, outcome donut, risk distribution, incidents by severity, deployments by environment), recent/high-risk feeds, project overview table, date range and project filters, and empty states. |
| Audit Logging | Complete | Immutable write-only event trail covering auth, user, project, deployment, environment, incident, and rollback events with recursive secret redaction, search, filters, pagination, and JSON metadata viewer. |
| Frontend UI System | Complete | Collapsible dark-slate sidebar, responsive mobile drawer, breadcrumbs, live notification popover, profile menu, and reusable components (`MetricCard`, `DataTable`, `StatusBadge`, `RiskBadge`, `LoadingSkeleton`, `EmptyState`, `ErrorState`, `ConfirmationDialog`, `ToastNotification`, `SearchInput`, `FilterBar`, `PageHeader`, `Modal`, `Pagination`). |
| Documentation | Complete | `README.md`, `API_DOCUMENTATION.md`, `DEVELOPMENT_LOG.md`, `OVERNIGHT_REPORT.md`, `.env.example`, `server/.env.example`, `client/.env.example`, `.gitignore`. |

---

## 2. Files & Modules Created

- **Root:** `package.json`, `.gitignore`, `.env.example`, `README.md`, `API_DOCUMENTATION.md`, `DEVELOPMENT_LOG.md`, `OVERNIGHT_REPORT.md`
- **Server (`server/`):**
  - Entry & config: `package.json`, `index.js`, `vitest.config.js`, `.env.example`, `src/app.js`, `src/seed.js`, `src/devMemory.js`, `src/config/env.js`, `src/config/db.js`
  - Models (`src/models/`): `User.js`, `Project.js`, `Deployment.js`, `EnvironmentConfig.js`, `Incident.js`, `RollbackSimulation.js`, `AuditLog.js`
  - Middleware (`src/middleware/`): `auth.js`, `validate.js`, `errorHandler.js`
  - Validators (`src/validators/`): `commonValidators.js`, `authValidators.js`, `projectValidators.js`, `deploymentValidators.js`, `environmentValidators.js`, `incidentValidators.js`, `rollbackValidators.js`
  - Utils (`src/utils/`): `ApiError.js`, `ApiResponse.js`, `asyncHandler.js`, `constants.js`, `crypto.js`, `logger.js`
  - Services (`src/services/`): `auditService.js`, `authService.js`, `projectService.js`, `deploymentService.js`, `environmentService.js`, `riskEngine.js`, `incidentService.js`, `rollbackService.js`, `dashboardService.js`, `seedService.js`
  - Controllers (`src/controllers/`): `authController.js`, `userController.js`, `projectController.js`, `deploymentController.js`, `riskController.js`, `environmentController.js`, `incidentController.js`, `rollbackController.js`, `auditController.js`, `dashboardController.js`
  - Routes (`src/routes/`): `index.js`, `authRoutes.js`, `userRoutes.js`, `projectRoutes.js`, `deploymentRoutes.js`, `riskRoutes.js`, `environmentRoutes.js`, `incidentRoutes.js`, `rollbackRoutes.js`, `auditRoutes.js`, `dashboardRoutes.js`
  - Tests (`src/tests/`): `setup.js`, `riskEngine.test.js`, `environmentCompare.test.js`, `api.integration.test.js`
- **Client (`client/`):**
  - Entry & config: `package.json`, `vite.config.js`, `index.html`, `.env.example`, `src/main.jsx`, `src/App.jsx`, `src/index.css`
  - Context & hooks: `src/context/AuthContext.jsx`, `src/context/ToastContext.jsx`, `src/hooks/useDebounce.js`
  - Services & utils: `src/services/api.js`, `src/services/endpoints.js`, `src/utils/constants.js`, `src/utils/format.js`
  - Layouts & auth guard: `src/layouts/AppLayout.jsx`, `src/layouts/AuthLayout.jsx`, `src/components/auth/ProtectedRoute.jsx`
  - UI components (`src/components/ui/`): `MetricCard.jsx`, `DataTable.jsx`, `StatusBadge.jsx`, `RiskBadge.jsx`, `LoadingSkeleton.jsx`, `EmptyState.jsx`, `ErrorState.jsx`, `ConfirmationDialog.jsx`, `ToastNotification.jsx`, `SearchInput.jsx`, `FilterBar.jsx`, `PageHeader.jsx`, `Modal.jsx`, `Pagination.jsx`
  - Pages (`src/pages/`): `LoginPage.jsx`, `RegisterPage.jsx`, `OverviewPage.jsx`, `ProjectsPage.jsx`, `ProjectDetailPage.jsx`, `DeploymentsPage.jsx`, `DeploymentDetailPage.jsx`, `RiskAssessmentPage.jsx`, `EnvironmentsPage.jsx`, `IncidentsPage.jsx`, `RollbacksPage.jsx`, `AuditLogsPage.jsx`, `SettingsPage.jsx`, `NotFoundPage.jsx`
  - Tests (`src/tests/`): `setup.js`, `components.test.jsx`

---

## 3. Dependencies Installed

- **Server (`server/package.json`, 252 packages installed):**
  - Runtime: `express`, `mongoose`, `bcryptjs`, `jsonwebtoken`, `zod`, `helmet`, `cors`, `cookie-parser`, `dotenv`, `express-rate-limit`, `morgan`
  - Dev: `vitest`, `supertest`, `mongodb-memory-server`, `nodemon`
- **Client (`client/package.json`, 243 packages installed):**
  - Runtime: `react` (18.3.1), `react-dom` (18.3.1), `react-router-dom`, `axios`, `recharts` (2.15.x), `lucide-react`
  - Dev: `vite`, `@vitejs/plugin-react`, `tailwindcss` (v4), `@tailwindcss/vite`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`

---

## 4. Tests Executed & Actual Results

| Suite | Command | Exit Code | Result |
| --- | --- | --- | --- |
| Backend unit & integration | `npm --prefix server test` | `0` | **3/3 files passed, 15/15 tests passed** (`riskEngine.test.js`: 6, `environmentCompare.test.js`: 1, `api.integration.test.js`: 8; 4.64s) |
| Frontend component & page tests | `npm --prefix client test` | `0` | **1/1 file passed, 10/10 tests passed** (`components.test.jsx`: 10; 2.34s) |
| Production env fail-fast | `NODE_ENV=production node -e "import('./src/config/env.js')"` | `1` (expected) | Correctly threw `Missing or insecure required environment variable: JWT_SECRET (min 16 chars)` |
| Production CORS check | Fetch `/api/health` with disallowed `Origin` | `0` | Returned `403 {"success":false,"message":"Origin not allowed by CORS policy","code":"CORS_DENIED"}` |
| Seed idempotency check | `seedDemoData()` invoked twice on in-memory DB | `0` | First run seeded cleanly; second run skipped cleanly |

---

## 5. Frontend Build Result

- Command: `npm --prefix client run build`
- Exit code: `0` (4.04s, 2,093 modules transformed)
- Output chunks in `client/dist/`:
  - `index.html` (1.22 kB)
  - `assets/index-CdpXZSoW.css` (41.79 kB)
  - `assets/icons-BFbI99tR.js` (21.49 kB)
  - `assets/vendor-I8YazcvZ.js` (165.78 kB)
  - `assets/index-DatDCMSu.js` (227.99 kB)
  - `assets/charts-CTqakUIt.js` (435.16 kB)

---

## 6. Backend Startup & UI Verification Results

- **API smoke test (`node server/src/devMemory.js` on `:5055`):** Passed — `GET /api/health` returned `200` (`database: connected`), seeded Admin login succeeded, `/api/dashboard/summary` returned live DB metrics (`4` projects, `11` deployments, `5` successful, `2` failed, `4` active incidents, `38` avg risk, `71.4%` success rate), `/api/risk/portfolio` returned matching counts, and `/api/environments/compare` confirmed zero secret leakage.
- **Browser QA verification (`http://localhost:5173`):** All 9 navigation sections plus login and deployment detail page loaded live data with **0 console errors** and **0 unexpected HTTP errors** (only expected unauthenticated `GET /api/auth/me` `401` checks on `/login`). Interactive What-If calculator, secret masking (`"Set"`), and **Simulation Only** disclaimer all verified. Temporary servers were stopped cleanly afterwards.

---

## 7. Database Connection Status

- **Verified (2026-12-18 snapshot):** `mongodb-memory-server` with real Mongoose 8 models, indexes, aggregations, and queries.
- **Historical 2026-12-18 note (superseded by Section 13):** Live MongoDB Atlas was not configured yet during the overnight run; live Atlas `releaseguard` connectivity, seeding, and persistence were subsequently verified on 2026-12-19.

---

## 8. Remaining Bugs & Limitations

- **No failing tests or known functional bugs.**
- **Historical 2026-12-18 note (superseded by Section 13):** Live Atlas connectivity was later verified on 2026-12-19 (`37/37` checks passed).
- **Non-blocking warnings:**
  - `recharts@2.15.4` logs an npm deprecation notice recommending Recharts v3 (kept on v2 for React 18 compatibility).
  - Vitest `jsdom` prints a benign Recharts `<ResponsiveContainer>` `width(0)/height(0)` layout warning during unit testing (does not occur in a real browser).
- **Simulation only:** Rollback simulation never touches live cloud/production infrastructure.
- **Irreversible secret hashes:** Rotating `SECRET_HASH_KEY` requires re-entering secret values.

---

## 9. Exact Commands to Run the Application

```powershell
cd D:\Projects\RELEASEGUARD

# Quick demo without MongoDB installed (dev only)
npm run dev:server:memory

# Or with MongoDB / Atlas
copy server\.env.example server\.env
copy client\.env.example client\.env
# Fill MONGODB_URI, JWT_SECRET, SECRET_HASH_KEY in server\.env
npm run seed
npm run dev:server

# Second terminal: start Vite frontend (http://localhost:5173)
npm run dev:client

# Verification commands
npm run test:server
npm run test:client
npm run build
```

---

## 10. Remaining Work Required Before Submission *(Historical 2026-12-18 Checklist — All Completed)*

> All five items below were subsequently completed on 2026-12-19: local Git identity configured, commits pushed to public `https://github.com/Koushikk96/RELEASEGUARD` (`main`), live Atlas `releaseguard` verified (`37/37` checks), and 11 desktop screenshots added under `docs/screenshots/`. Kept below for historical auditability.

1. **Configure Git author & commit staged changes** (blocked autonomously because `git config user.name` and `user.email` are unset):
   ```powershell
   cd D:\Projects\RELEASEGUARD
   git config user.name "Your Name"
   git config user.email "you@example.com"
   git commit -m "feat: complete RELEASEGUARD full-stack application"
   ```
2. **Authenticate GitHub CLI and push** (blocked autonomously because `gh auth status` reports not logged in):
   ```powershell
   gh auth login
   gh repo create RELEASEGUARD --private --source=. --remote=origin --push
   # (Or add your existing remote: git remote add origin <url> ; git push -u origin main)
   ```
3. **Verify against live MongoDB Atlas** by adding your `MONGODB_URI` to `server/.env`, running `npm run seed`, and smoke-testing `npm run dev:server`.
4. **Capture screenshots** under `docs/screenshots/` and add them to the Screenshots section in `README.md` if required by the assessment rubric.
5. **Reopen `D:\Projects\RELEASEGUARD`** as your IDE workspace folder (replacing the missing `d:\Projects\Sentinel-AI`).

---

## 11. Final Submission Readiness Audit

Completed with no architectural changes (documentation updated only):

- **Frontend API wiring & dead-UI scan (14 pages):**
  - Every functional page calls live API endpoints via `client/src/services/endpoints.js` (and `LoginPage`/`RegisterPage` call `useAuth().login`/`register` backed by `authApi`).
  - `0` no-op click/submit/change handlers, `0` `TODO`/`FIXME`/mock placeholders, `0` `console.*` statements, `0` `<button>` elements missing an explicit `type` attribute, `0` `dangerouslySetInnerHTML` usages, `0` JWT tokens persisted in `localStorage`.
  - Confirmed `IncidentsPage.jsx` calls `deploymentsApi.list({ projectId, limit: 50 })` for linking incidents to deployments.
- **Backend route protection & security scan:**
  - All resource routers (`projects`, `deployments`, `risk`, `environments`, `incidents`, `rollbacks`, `audit-logs`, `dashboard`, `users`) enforce `router.use(authenticate)`.
  - Intentionally unauthenticated routes: `GET /api/health`, `POST /api/auth/register`, `POST /api/auth/login`, and `POST /api/auth/logout` (optional token decoding for audit only).
  - Role restrictions (`Admin`/`Developer` for writes, `Admin` for user management, last-Admin protection) and ownership/membership checks (`assertProjectAccess`) are enforced server-side.
  - `passwordHash` and `secretFingerprint` are marked `select: false`, stripped in `toJSON`/`toObject`, and referenced solely in their owning model, `authService`, `environmentService`, and `seedService`. `0` hardcoded credentials, `0` `eval`/`new Function`, `0` `Math.random` usages. `console.log` appears only in CLI/startup scripts (`seed.js`, `devMemory.js`) and the redacting `logger.js` utility.
- **MongoDB Atlas configuration check:**
  - Added explicit step-by-step Atlas setup instructions (`Database Access`, `Network Access`, `mongodb+srv://` URI format with `/releaseguard` and URL-encoded password) and `COOKIE_SAME_SITE` guidance to `README.md`.
  - `env.js` fails fast in `NODE_ENV=production` when `JWT_SECRET` or `SECRET_HASH_KEY` is missing/short; `db.js` fails fast whenever `MONGODB_URI` is unset.
  - **Live Atlas connectivity remains unverified** because no Atlas credentials were provided and `mongod`/`mongosh` are not installed locally.
- **Git staging & identity check:**
  - `123` staged files inspected: `0` `node_modules/`, `0` `dist/`, `0` `.env` (only `.env.example` templates), `0` key/certificate/DB files, `0` staged secret pattern hits, `0` unstaged/untracked files before updating `README.md` and `OVERNIGHT_REPORT.md` (re-staged immediately after editing).
  - **No Git identity was configured and no commit was created.** Global `user.name`/`user.email` are unset, no remote is configured, and `gh auth status` reports not logged in.
- **Runtime server note:** The temporary verification servers used during browser QA were shut down cleanly afterward; start them with `npm run dev:server:memory` and `npm run dev:client` before refreshing `http://localhost:5173`.

---

## 12. Final Live Application Verification (2026-12-18)

Executed against the live stack started via `npm run dev:server:memory` (MongoDB `7.0.24` via `mongodb-memory-server`, port `5000`) and `npm run dev:client` (Vite `6.4.6`, port `5173`).

### Browser-Tested Functional & Responsiveness Workflows

| # | Workflow | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Auth & registration validation | **PASS** | Unauthenticated redirect to `/login`; empty login & weak password (`"short"`) error banners; registered `QA Tester` (`Developer`) → Empty State (`0` projects); logout returned to `/login`. |
| 2 | Admin login & Overview dashboard | **PASS** | Logged in as `Maya Patel`; verified live KPIs (`4` projects, `11` deployments, `5` successful, `2` failed, `4` active incidents / `1` critical, `38/100` avg risk, `71.4%` success rate) and all 5 Recharts charts. |
| 3 | Project CRUD round-trip | **PASS** | Created `QA Live Service`, viewed detail page, edited description (`Updated QA description`), verified persistence, deleted via `ConfirmationDialog` in cleanup. |
| 4 | Deployment lifecycle & risk engine | **PASS** | Created `v1.0.0` (2 failed tests, no rollback plan) → `Pending`, `MEDIUM · 40`; transitioned `Pending → Building → Testing`; appended `"Live QA test log entry"`; verified factor breakdown & live What-If calculator (`0 → 25 → 60`). |
| 5 | Environments & secret masking | **PASS** | Saved `QA_LIVE_SECRET` (`Mark as Secret`) → UI displayed `"Set"`, raw value never present in DOM/HTML/API; added differing `QA_MODE` values across Dev/Prod → flagged `Config Drift`. |
| 6 | Incidents CRUD & resolution | **PASS** | Reported `QA Critical Outage` (`Critical`, assigned to `Maya Patel`) → `Critical Unresolved` incremented `1 → 2`; quick resolve updated status to `Resolved` and returned count to `1`. |
| 7 | Rollback simulation | **PASS** | Confirmed `Simulation Only` badge & banner; previewed `Payments Gateway API` `v4.2.0-rc2 → v4.1.1`; submitted drill → 4-step report modal & persisted in history. |
| 8 | Audit logs & Settings / Admin users | **PASS** | Verified audit entries (`Project Created/Updated`, `Deployment Created/Transitioned/Logs Added`, `Env Config Created`, `Incident Created/Resolved`, `Rollback Simulated`) & sanitized metadata modal; verified Settings forms & `QA Tester` in Admin user table. |
| 9 | Viewer read-only RBAC & data isolation | **PASS** | Signed in as `Elena Brooks` (`Viewer`); saw only 3 assigned projects (`9` deployments); all mutation controls & Admin user table hidden. |
| 10 | Responsiveness (`1440×900`, `1280×720`, `768×1024`, `390×844`) | **PASS** | Desktop sidebar (`256px`), tablet/mobile drawer opens & closes on nav, stacked mobile cards/charts with no page overflow. Fixed Admin `ProjectsPage` table fit at `1280×720` (`958px / 958px`, zero horizontal scroll). |

### Live HTTP Security & RBAC Results (`41/41 PASS`)
- Unauthenticated `GET` to `/auth/me`, `/projects`, `/deployments`, `/risk/portfolio`, `/incidents`, `/rollbacks/history`, `/audit-logs`, `/dashboard/summary`, `/users` → all `401`.
- Invalid JWT → `401 TOKEN_INVALID`.
- Seeded Admin/Developer/Viewer logins → `200`, zero `passwordHash` or `tokenVersion` fields in responses.
- Viewer write attempts (`POST/PATCH/DELETE /projects`, `POST /deployments`, `PUT /environments`, `POST /incidents`, `POST /rollbacks/simulate`, `GET /users`) → all `403`.
- Developer admin endpoints (`GET /users`, `PATCH /users/:id/role`) → `403`.
- Fresh outsider Developer cross-project attempts on Admin's project/deployment/env compare → all `403`; outsider dashboard showed `0` projects.
- Secret values (`LIVE_SUPER_SECRET_NEVER_EXPOSE_88421` and seeded demo secrets) absent from `PUT /environments`, `GET /environments`, `GET /environments/compare`, and `GET /audit-logs`.
- Invalid lifecycle jump `Pending → Production` → `409 INVALID_LIFECYCLE_TRANSITION`.

### Live Defects Found & Fixed
1. **`client/src/pages/RollbacksPage.jsx`:** Switching projects briefly fired `GET /api/rollbacks/preview` with the previous project's `deploymentId`, causing a transient HTTP `404` before the new project's deployments loaded. Fixed by guarding preview fetches on `deployments.some((d) => d._id === deploymentId && String(d.project?._id || d.project) === String(projectId))`. Re-verified across all 4 projects: **0** HTTP `404` or `>=400` responses.
2. **`client/src/pages/ProjectsPage.jsx`:** At `1280×720`, the Admin Projects table overflowed horizontally by ~45px, clipping the `Actions`/`Delete` buttons. Tightened `description`/`techStack` max-widths and moved `Updated` to `hidden 2xl:table-cell`. Re-verified at `1280×720`: **`958px` table inside `958px` wrapper (`fitsWithoutOverflow: true`)**.

### Live Backend & Frontend Log Audit
- **Backend log (298 lines):** `0` HTTP `500`s, `0` `"level":"error"` entries, `0` unhandled exceptions, `0` secret/password/fingerprint leaks. (1 pre-fix `404` from the `RollbacksPage` race condition noted above; `0` post-fix.)
- **Frontend log:** Only initial `ECONNREFUSED` proxy errors during the first ~75s while `mongodb-memory-server` downloaded MongoDB `7.0.24`; `0` errors afterward.
- **Browser console:** `0` console errors across all workflows and re-checks.
- **Shutdown:** Temporary live servers terminated cleanly (`LIVE_SERVERS_STOPPED`).

### Post-Fix Regression Results
- **Backend tests (`npm run test:server`):** Exit `0` — **3/3 files, 15/15 tests passed** (`5.04s`).
- **Frontend tests (`npm run test:client`):** Exit `0` — **1/1 file, 10/10 tests passed** (`3.30s`).
- **Frontend production build (`npm run build`):** Exit `0` — `client/dist/` built in **`4.48s`** (`index.html` 1.22 kB, `index-A3iSPS1j.css` 41.93 kB, `icons-BFbI99tR.js` 21.49 kB, `vendor-I8YazcvZ.js` 165.78 kB, `index-tbmGZej5.js` 228.26 kB, `charts-CTqakUIt.js` 435.16 kB).

### MongoDB Status
- **Memory-backed tests (`mongodb-memory-server`):** Used exclusively for isolated Vitest unit/integration suites (`npm run test:server`).
- **Live MongoDB Atlas (`releaseguard` on `Cluster0`):** Verified end-to-end on 2026-12-19 — see Section 13 below.

---

## 13. Final Live MongoDB Atlas & Production Verification (2026-12-19)

*Note: All credentials, connection strings, JWT secrets, HMAC keys, and generated demo passwords were strictly redacted and never printed or committed.*

### Connectivity Diagnostics & Resolution
- Initial blockers resolved before verification:
  1. Stripped duplicated `MONGODB_URI=` prefix in local `server/.env` (preserving `JWT_SECRET` and `SECRET_HASH_KEY`).
  2. Identified `ProTUN` (Proton VPN) silently dropping port `27017` payloads after TCP handshake; disconnecting VPN cleared the timeout.
  3. Identified ISP CGNAT rotating outbound IPv4s across `103.103.208.0/24` (causing `TLSV1_ALERT_INTERNAL_ERROR` against single `/32` rules); allowlisting `103.103.208.0/24` in Atlas Network Access resolved it immediately.
- **All 3 `Cluster0` shards (`ac-66dzrut-shard-00-00..02.my85z4z.mongodb.net:27017`):** **PASS — `TLSv1.3`**.
- **Mongoose connection (`server/.env`):** **PASS — `READY_STATE: 1`, database: `releaseguard`**.

### Seed Idempotency & Indexes (Real Atlas)
- **Seed run #1 (`npm run seed`):** Exit `0` — `{"User": 3, "Project": 4, "Deployment": 11, "EnvironmentConfig": 23, "Incident": 5, "RollbackSimulation": 1, "AuditLog": 4}`.
- **Seed run #2 (`npm run seed`):** Exit `0` — `"Seed skipped: Database already contains user records."` — **identical counts (PASS)**.
- **Unique indexes verified:** `User.email_1` (duplicate insert rejected with Mongo code `11000`) and `EnvironmentConfig.project_1_environment_1_key_1`.

### Live Atlas Functional, Security & Restart Persistence Suite (`37/37 PASS`)
- Health check (`database: connected`), Helmet header (`x-content-type-options: nosniff`), unauthenticated `401` rejections.
- Registration (`Developer` & `Viewer`, `passwordHash` omitted), duplicate email `409`, invalid password login `401`, bcrypt hash verified in Atlas, logout `200`.
- RBAC & tenant isolation: Developer `GET /users` → `403`, non-member Viewer `GET` Dev project → `403`, member Viewer `GET` → `200` and `PATCH` → `403`.
- Environments & secret masking: raw secrets and `secretFingerprint` absent from `PUT`, `compare`, and `audit-logs`; missing required key (`QA_SECRET`) and drift (`QA_FLAG`) detected.
- Deployment lifecycle: `Pending` start, invalid skip `Pending → Production` → `409`, valid transitions `Pending → Building → Testing → Staging → Production`.
- Risk scoring: `75 CRITICAL` (`25 + 20 + 15 + 15`) → `100` with unresolved `Critical` incident → `75` after resolving incident (`resolvedAt` set).
- Rollback simulation: persisted with `isSimulation: true`, target `v1.0.0`.
- Dashboard metrics & audit logs: exact Atlas-derived counts, zero secret leaks.
- **Hard backend restart persistence:** Terminated `node index.js`, restarted fresh process connected to Atlas, logged in as temporary test user, confirmed project (`description: "Updated on Atlas"`) and deployment (`v1.1.0`) persisted.
- **Targeted cleanup:** Deleted only temporary test records; final Atlas counts matched baseline seed exactly (`{"User": 3, "Project": 4, "Deployment": 11, "EnvironmentConfig": 23, "Incident": 5, "RollbackSimulation": 1, "AuditLog": 4}`).

### Production-Mode Security & Error-Handling Checks (Real Atlas)
- `NODE_ENV=production` fail-fast without `JWT_SECRET`: **PASS** (exited `1` with explicit error).
- `NODE_ENV=production` live server check on `:5062`: `healthStatus: 200`, `x-content-type-options: nosniff`, `x-frame-options: SAMEORIGIN`, allowed `Origin` echoed in `access-control-allow-origin`, disallowed `Origin` → `403 CORS_DENIED`, malformed JSON → `400 INVALID_JSON`, unknown route → `404 NOT_FOUND`.

### Separate Automated Test Suites & Build (Memory-Backed / jsdom)
- **Backend tests (`npm run test:server`):** **PASS** — **3/3 files, 15/15 tests passed** (`6.91s`; includes `api.integration.test.js`: 8, `riskEngine.test.js`: 6, `environmentCompare.test.js`: 1).
- **Frontend tests (`npm run test:client`):** **PASS** — **1/1 file, 10/10 tests passed** (`5.84s`).
- **Frontend production build (`npm run build`):** **PASS** — `client/dist/` built in **`4.70s`** (2,093 modules transformed).

### Demo Accounts Status
- Accounts `admin@releaseguard.local`, `developer@releaseguard.local`, and `viewer@releaseguard.local` exist in Atlas `releaseguard`.
- Because `SEED_*_PASSWORD` variables were not set in `server/.env`, `seed.js` generated random one-time passwords that were intentionally redacted from logs/reports. Configure `SEED_ADMIN_PASSWORD`, `SEED_DEV_PASSWORD`, and `SEED_VIEWER_PASSWORD` in `server/.env` and run `npm --prefix server run seed -- --reset` to assign known local demo passwords, or register a new account via `/register`.

### Final Documentation & Assessment Rerun (2026-12-19)
- Added evidence-based `Code0 Development Activities` (5 activities, explicitly noting raw Code0 prompt transcripts are not stored in the repository) to `README.md`, reconciled historical notes in `DEVELOPMENT_LOG.md` and `OVERNIGHT_REPORT.md`, and confirmed repository visibility is **`PUBLIC`** (`https://github.com/Koushikk96/RELEASEGUARD`, branch `main`).
- Fresh rerun results: `npm run test:server` **15/15 passed** (`5.24s`), `npm run test:client` **10/10 passed** (`2.97s`), `npm run build` **PASS** (`4.62s`, 2,093 modules), tracked-file scan `134` files / `0` forbidden / `0` secret hits, all `11/11` README screenshot links valid. *(Live Atlas `37/37` verification was not rerun during this doc-only finalization so Atlas records stayed untouched.)*

### Remaining Notes
- `server/.env` remains strictly local and Git-ignored (`.gitignore:10:server/.env`).
- **Screenshots captured:** 11 genuine `1440×900` desktop screenshots from the live Atlas-backed application are saved in `docs/screenshots/` (`01-login.png` through `10-admin-users.png`, including `05b-risk-assessment.png`) and embedded in `README.md`.
- Recharts `2.15.x` emits a benign npm deprecation notice recommending v3 (retained for React 18 compatibility).
