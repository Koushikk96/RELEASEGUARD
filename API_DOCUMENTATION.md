# RELEASEGUARD — REST API Documentation

Base URL (local development): `http://localhost:5000/api`

All protected routes require authentication via either:
- HTTP-only cookie (`rg_token`, set automatically on login/registration), or
- `Authorization: Bearer <token>` header.

## Response Format

Success:
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

Error:
```json
{
  "success": false,
  "message": "Human-readable error description",
  "code": "ERROR_CODE",
  "details": [{ "field": "email", "message": "Please provide a valid email address" }]
}
```

## Roles & Access Control

- **Admin**: Full access across all users, roles, projects, deployments, environments, incidents, rollbacks, and audit logs.
- **Developer**: Create/read/update/delete owned or assigned projects and their deployments, environments, incidents, and rollback simulations. Cannot manage global user accounts.
- **Viewer**: Read-only access to owned or assigned projects and their resources (`403 Forbidden` on any mutation).

---

## Health

### `GET /health`
Public endpoint reporting API and database connection status.

---

## Authentication (`/auth`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Register a new account. First user on an empty instance becomes `Admin`; subsequent self-registrations accept `Developer` (default) or `Viewer`. Sets HTTP-only cookie. |
| POST | `/auth/login` | Public | Authenticate with `email` and `password`. Sets HTTP-only cookie and returns `{ user, token }`. |
| POST | `/auth/logout` | Optional | Clears auth cookie and logs logout event if authenticated. |
| GET | `/auth/me` | Required | Returns current authenticated user profile (never includes `passwordHash`). |
| PATCH | `/auth/me` | Required | Update current user `name` and `jobTitle`. Role changes are ignored here. |
| POST | `/auth/change-password` | Required | Verify `currentPassword`, update to `newPassword`, increment `tokenVersion` (revoking older sessions), issue fresh cookie/token. |

---

## Users (`/users`)

| Method | Path | Auth / Role | Description |
| --- | --- | --- | --- |
| GET | `/users/assignable` | Required | Minimal list of active users for incident assignment dropdowns. |
| GET | `/users` | Admin | Full list of all platform users. |
| PATCH | `/users/:id/role` | Admin | Update user role (`Admin`, `Developer`, `Viewer`). Revokes prior sessions. |
| PATCH | `/users/:id/status` | Admin | Activate or deactivate a user account (`{ isActive: boolean }`). |

---

## Projects (`/projects`)

| Method | Path | Auth / Role | Description |
| --- | --- | --- | --- |
| GET | `/projects` | Required | Paginated list of accessible projects with deployment/incident stats. Query: `page`, `limit`, `search`, `status`. |
| POST | `/projects` | Admin, Developer | Create a new project (`name`, `description`, `repositoryUrl`, `techStack`, `status`). |
| GET | `/projects/:id` | Required (Access) | Full project details including associated deployments, incidents, and stats. |
| PATCH | `/projects/:id` | Admin, Developer (Access) | Update project metadata. |
| DELETE | `/projects/:id` | Admin or Owner | Cascade delete project and all associated deployments, env configs, incidents, and rollback simulations. |
| POST | `/projects/:id/members` | Admin or Owner | Add collaborator by `email` or `userId`. |
| DELETE | `/projects/:id/members/:userId` | Admin or Owner | Remove collaborator from project. |

---

## Deployments (`/deployments`)

Lifecycle state machine (enforced strictly on backend):

- `Pending` → `Building`, `Failed`
- `Building` → `Testing`, `Failed`
- `Testing` → `Staging`, `Failed`
- `Staging` → `Production`, `Failed`
- `Production` → *(terminal)*
- `Failed` → *(terminal)*

Invalid transitions return `409 Conflict` with code `INVALID_LIFECYCLE_TRANSITION`.

| Method | Path | Auth / Role | Description |
| --- | --- | --- | --- |
| GET | `/deployments` | Required | List deployments with live risk evaluations. Query: `page`, `limit`, `projectId`, `status`, `environment`, `search`. |
| POST | `/deployments` | Admin, Developer | Queue a new deployment (always initialized at `Pending`). |
| GET | `/deployments/:id` | Required (Access) | Deployment details, `allowedTransitions`, build logs, history, and live risk breakdown. |
| POST | `/deployments/:id/transition` | Admin, Developer | Transition deployment to `targetStatus` with optional `note`, `testResults`, `hasRollbackPlan`, `logMessage`. |
| PATCH | `/deployments/:id` | Admin, Developer | Update readiness metadata (`hasRollbackPlan`, `rollbackPlanNotes`, `releaseNotes`, `testResults`) and recalculate risk snapshot. |
| POST | `/deployments/:id/logs` | Admin, Developer | Append structured log entry (`level`, `stage`, `message`). |
| DELETE | `/deployments/:id` | Admin, Developer | Delete deployment record. |

---

## Risk Assessment (`/risk`)

Deterministic 0–100 scoring factors (each counted at most once):
- Failed tests: **+25**
- Missing required environment variables in target env: **+20**
- Unresolved critical incidents on project: **+25**
- Missing rollback plan: **+15**
- Environment configuration inconsistency / drift: **+15**

Classifications: `LOW` (0–24, `READY`), `MEDIUM` (25–49, `CAUTION`), `HIGH` (50–74, `BLOCKED`), `CRITICAL` (75–100, `BLOCKED`).

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/risk/portfolio` | Required | Portfolio summary, distribution counts, and deployments ranked by highest risk. Optional `?projectId=...`. |
| GET | `/risk/deployments/:id` | Required (Access) | Full explainable risk evaluation (score, factors, passed checks, recommendations) for one deployment. |
| POST | `/risk/evaluate` | Required | Stateless deterministic calculator for what-if scenarios. |

---

## Environments (`/environments`)

Zero-exposure secret handling: values marked `isSecret: true` are converted to irreversible HMAC-SHA256 fingerprints server-side and compared with `crypto.timingSafeEqual`. Plaintext secrets and fingerprints are never returned in API responses or written to audit logs.

| Method | Path | Auth / Role | Description |
| --- | --- | --- | --- |
| GET | `/environments?projectId=...` | Required (Access) | Masked list of environment config entries. Optional `&environment=Development|Staging|Production`. |
| GET | `/environments/compare?projectId=...` | Required (Access) | Cross-environment comparison matrix (`MATCH`, `MISSING`, `DRIFT`) and summary stats. |
| PUT | `/environments` | Admin, Developer | Create or update an environment variable entry and return updated comparison matrix. |
| DELETE | `/environments/:projectId/:configId` | Admin, Developer | Delete an environment variable entry and return updated comparison matrix. |

---

## Incidents (`/incidents`)

| Method | Path | Auth / Role | Description |
| --- | --- | --- | --- |
| GET | `/incidents` | Required | Paginated incidents plus `counts` (`open`, `investigating`, `unresolved`, `criticalUnresolved`). Query: `projectId`, `severity`, `status`, `search`, `assignedToId`. |
| POST | `/incidents` | Admin, Developer | Create incident (`title`, `description`, `severity`, `status`, `projectId`, optional `deploymentId`, `assignedToId`, `resolutionNotes`). |
| GET | `/incidents/:id` | Required (Access) | Retrieve single incident. |
| PATCH | `/incidents/:id` | Admin, Developer | Update incident fields/status/notes. Automatically sets or clears `resolvedAt` when moving between unresolved and resolved/closed states. |
| DELETE | `/incidents/:id` | Admin, Developer | Delete incident record. |

---

## Rollback Simulation (`/rollbacks`)

All operations are explicitly marked `isSimulation: true`. RELEASEGUARD never connects to or mutates live production infrastructure.

| Method | Path | Auth / Role | Description |
| --- | --- | --- | --- |
| GET | `/rollbacks/preview?projectId=...&deploymentId=...` | Required (Access) | Identify the last successful `Production` deployment in the same environment, compute risk deltas, and surface warnings. |
| POST | `/rollbacks/simulate` | Admin, Developer | Execute and persist a dry-run rollback simulation with ordered verification steps. Returns `409 Conflict` if no prior healthy baseline exists. |
| GET | `/rollbacks/history` | Required | Paginated history of recorded simulations. Query: `projectId`, `environment`, `page`, `limit`. |

---

## Analytics Dashboard (`/dashboard`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/dashboard/summary` | Required | Live DB-derived executive metrics, chart series, recent deployments/incidents, high-risk deployments, and project overview. Query: `range=7d|30d|90d|all`, optional `projectId`. |

---

## Audit Logs (`/audit-logs`)

Immutable audit trail (no update or delete endpoints). All sensitive fields are recursively redacted before persistence.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/audit-logs` | Required | Paginated audit trail scoped to user permissions (Admins see all). Query: `page`, `limit`, `search`, `action`, `entityType`, `actorId`, `projectId`, `from`, `to`. |
