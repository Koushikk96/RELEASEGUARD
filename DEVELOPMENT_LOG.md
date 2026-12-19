# RELEASEGUARD — Development Log

This log records the actual implementation phases, key engineering decisions, AI-assisted development workflow, defects caught and resolved during verification, and actual test outcomes.

---

## Environment Discovery

- Requested workspace: `D:\Projects\RELEASEGUARD` (existed on disk and was initially empty).
- Toolchain verified on host: `node v24.19.0`, `npm 11.17.0`, `git 2.55.0.windows.5`, GitHub CLI `gh` installed.
- Database tools: `mongod` and `mongosh` were **not** installed locally, and initially no external MongoDB Atlas credentials were provided (live Atlas `releaseguard` was later configured and verified on 2026-12-19; see Verified Test & Build Results below).
  - Mitigation: Built standard Mongoose + `MONGODB_URI` connectivity for production/Atlas (`server/index.js`), plus `mongodb-memory-server` for automated tests and an explicit non-production dev launcher (`server/src/devMemory.js`). Production mode (`NODE_ENV=production`) refuses to start without a real `MONGODB_URI`, `JWT_SECRET`, and `SECRET_HASH_KEY`.

---

## Implementation Phases Completed

1. **Phase 1 — Workspace inspection & scaffolding:** Created `client/` and `server/` structure, root `package.json`, `.gitignore`, `.env.example`, `server/.env.example`, `client/.env.example`, Vitest and Vite configs. Installed dependencies in both packages (server: 252 packages, client: 243 packages).
2. **Phase 2 — Database models & core backend:** Implemented 7 Mongoose schemas (`User`, `Project`, `Deployment`, `EnvironmentConfig`, `Incident`, `RollbackSimulation`, `AuditLog`) with appropriate indexes, `select: false` sensitive fields, and `toJSON` transforms that strip internal/sensitive fields.
3. **Phase 3 — Authentication, security & validation:** Built `bcryptjs` hashing, JWT auth with HTTP-only cookies and `Bearer` header support, `tokenVersion` session revocation, Zod schemas for request validation, Helmet, CORS policy, rate limiting on auth routes, NoSQL operator key stripping, ObjectId validation, and centralized error handling.
4. **Phases 4–10 — Domain services & REST APIs:**
   - **Projects:** Full CRUD, cascade delete, team member access control, per-project deployment/incident aggregations.
   - **Deployments:** Strict transition map (`Pending → Building → Testing → Staging → Production`, active → `Failed`), transition history with actor & timestamps, structured build logs, readiness metadata updates.
   - **Risk Engine:** Pure, deterministic 0–100 scoring (`evaluateDeploymentRisk`) with deduplicated factor codes, no double-counting of missing required target-env keys as config drift, transparent checks list, and actionable recommendations.
   - **Environments:** Cross-env comparison matrix (`Development`, `Staging`, `Production`) using irreversible HMAC-SHA256 secret fingerprints compared via `crypto.timingSafeEqual` so raw secrets are never persisted, returned, or logged.
   - **Incidents:** CRUD with deployment-project ownership validation, assignee lookup, `resolvedAt` lifecycle management, and live feed into risk scoring (`Critical` unresolved = +25).
   - **Rollback Simulation:** Clearly marked `isSimulation: true`, finds last successful `Production` baseline in the same environment, evaluates risk deltas, records ordered verification steps, persists history.
   - **Audit Logging:** Immutable write-only event log with recursive secret key redaction.
   - **Dashboard Analytics:** 100% database-derived metrics and 5 Recharts series scoped strictly to accessible projects.
5. **Phases 11–12 — Frontend design & API integration:** Built the dark-slate enterprise SaaS layout (`AppLayout`, `AuthLayout`), 12+ reusable UI components (`MetricCard`, `DataTable`, `StatusBadge`, `RiskBadge`, `LoadingSkeleton`, `EmptyState`, `ErrorState`, `ConfirmationDialog`, `ToastNotification`, `SearchInput`, `FilterBar`, `PageHeader`, `Modal`, `Pagination`), and all 9 navigation sections plus project/deployment detail views and auth pages wired to live API endpoints.
6. **Phase 13 — Automated tests:**
   - Backend (`server/src/tests/`): unit tests for deterministic risk scoring & boundary checks, unit tests for environment comparison & secret masking, and full Supertest integration suite covering auth, RBAC, cross-user isolation, CRUD, lifecycle enforcement, risk recalculation, rollback simulation, audit redaction, and dashboard metrics.
   - Frontend (`client/src/tests/`): Vitest + React Testing Library tests covering `RiskBadge`, `StatusBadge`, `LoadingSkeleton`, `EmptyState`, `ErrorState`, `ProtectedRoute`, `LoginPage` validation, and `OverviewPage` empty state.
7. **Phase 14 — Debugging & Verification:**
   - **Defect #1 caught by integration tests:** `GET /api/dashboard/summary` returned metrics nested under `res.data` (consistent with the global `sendSuccess` envelope), while `OverviewPage.jsx`, `AppLayout.jsx`, and the test initially read `res.metrics` / `res.highRiskDeployments` at the top level. Fixed all consumers to read `res.data`.
   - **Defect #2 caught by Vitest single-fork runner:** Re-importing model files in multiple test files triggered Mongoose `OverwriteModelError`. Added `mongoose.models.<Name> || mongoose.model(...)` guards across all 7 models.
   - **Visual/interactive verification:** Booted temporary local stack (`devMemory.js` on `:5000` + Vite on `:5173`) and inspected every page via the browser QA agent. Verified live data rendering across all pages, interactive What-If risk calculator (`MEDIUM · 25`), secret masking (`"Set"` in UI and API), Simulation Only banner, zero console errors, and zero unexpected failed network requests (only expected unauthenticated `GET /api/auth/me` `401` on `/login`).
   - **Defect #3 caught during security/edge-case audit:** CORS origin rejections previously raised a plain `Error` (resulting in `500`), `getProjectDetail` capped `stats.totalDeployments`/`stats.openIncidents` at the 20-item preview limit, `updateUserRole`/`updateUserStatus` allowed demoting the sole remaining Admin, and malformed query `actorId`/`assignedToId` values could trigger `CastError`. All four were fixed cleanly (`403 CORS_DENIED`, `countDocuments()`, `409 LAST_ADMIN_PROTECTED`, and ObjectId regex guards).
   - **Defect #4 caught by expanded frontend tests:** Recharts `<ResponsiveContainer>` threw `ReferenceError: ResizeObserver is not defined` inside `jsdom`. Added a minimal `ResizeObserver` stub in `client/src/tests/setup.js`.
8. **Phase 15 — Documentation, Screenshots & Git:** Completed `README.md` (including `Code0 Development Activities` and 11 live Atlas desktop screenshots under `docs/screenshots/`), `API_DOCUMENTATION.md`, `DEVELOPMENT_LOG.md`, `OVERNIGHT_REPORT.md`, and `.env.example` files. Published cleanly to `https://github.com/Koushikk96/RELEASEGUARD` (`main`).

---

## Verified Test & Build Results

- **Backend tests (`npm run test:server`, isolated `mongodb-memory-server`):** Exit code `0` — **3/3 test files passed, 15/15 tests passed** (rerun 2026-12-19: `5.24s`; earlier post-fix baseline: `4.64s`).
  - `src/tests/riskEngine.test.js`: 6 passed
  - `src/tests/environmentCompare.test.js`: 1 passed
  - `src/tests/api.integration.test.js`: 8 passed
- **Frontend tests (`npm run test:client`, `jsdom`):** Exit code `0` — **1/1 test file passed, 10/10 tests passed** (rerun 2026-12-19: `2.97s`; earlier post-fix baseline: `2.34s`).
  - `src/tests/components.test.jsx`: 10 passed
- **Frontend production build (`npm run build`):** Exit code `0` — built `client/dist/` (rerun 2026-12-19: `4.62s`, 2,093 modules; earlier post-fix baseline: `4.04s`; split chunks: `icons`, `vendor`, `index`, `charts`).
- **Backend smoke test (`node src/devMemory.js`):** Passed (`GET /api/health` returned `200`, `database: connected`; login, dashboard metrics, risk portfolio, and secret-free environment comparison all verified).
- **Production fail-fast & CORS checks:** Confirmed `NODE_ENV=production` refuses startup without `JWT_SECRET` (exit code `1`), disallowed origins return `403 CORS_DENIED`, Helmet headers (`nosniff`, `SAMEORIGIN`) are set, malformed JSON returns `400 INVALID_JSON`, and unknown routes return `404 NOT_FOUND`.
- **Live MongoDB Atlas verification (2026-12-19, separate from memory-backed tests):**
  - Diagnosed and resolved two environment issues: stripped a duplicated `MONGODB_URI=` prefix in local `server/.env`, and identified that Proton VPN (`ProTUN`) silently dropped port `27017` payloads while the ISP's CGNAT rotated outbound IPs across `103.103.208.0/24` (causing Atlas `TLSV1_ALERT_INTERNAL_ERROR` on a single `/32`).
  - After disconnecting VPN and allowlisting `103.103.208.0/24`, all 3 `Cluster0` shards passed `TLSv1.3` and Mongoose connected cleanly to database `releaseguard` (`READY_STATE: 1`).
  - **Seed idempotency:** Run #1 seeded `User: 3, Project: 4, Deployment: 11, EnvironmentConfig: 23, Incident: 5, RollbackSimulation: 1, AuditLog: 4`; Run #2 skipped cleanly with identical counts.
  - **Live API & persistence:** **37/37 checks passed** (duplicate email index `11000`, bcrypt hashing, RBAC, tenant isolation, risk scoring `75 → 100 → 75`, secret masking, rollback simulation, audit redaction, hard backend restart persistence of user/project/deployment, and surgical cleanup back to exact demo seed counts).
- **Live browser QA:** Verified all 10 interactive workflows across `1440×900`, `1280×720`, `768×1024`, and `390×844` (`0` console errors); caught and fixed `RollbacksPage.jsx` stale-`deploymentId` `404` race condition and `ProjectsPage.jsx` `1280×720` Admin table overflow (`958px / 958px`).

---

## Notable Technical Decisions

- **ESM throughout:** Matches Vite, Vitest, and modern Node.js 24 seamlessly.
- **Express 4 instead of Express 5:** Selected for battle-tested compatibility across `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, and `supertest`.
- **Recharts 2.15 + React 18:** Chosen to avoid React 19 peer dependency conflicts with Recharts 2.
- **HMAC-SHA256 secret fingerprinting instead of reversible encryption:** Since RELEASEGUARD never needs to display or export secret values, irreversible fingerprinting with constant-time comparison eliminates plaintext exposure risk entirely.
- **No double-counted risk factors:** Missing required variables in a deployment's target environment trigger `MISSING_ENV_VARS` (+20) only, while `CONFIG_INCONSISTENCY` (+15) flags value drift or skew affecting sibling environments.
- **Ownership + RBAC enforcement:** Admins oversee the full instance; Developers only manage projects they own or belong to; Viewers have read-only access to assigned projects. First registration on a fresh DB becomes `Admin`, and subsequent self-registrations cannot escalate to `Admin`.
- **AI-assisted development:** Used AI assistance to scaffold modules, implement Express/Mongoose services, design React/Tailwind pages, write Vitest/Supertest tests, diagnose test failures, and verify UI behavior via browser automation. Every test result, build result, and smoke check recorded above was directly executed and observed in this environment.
