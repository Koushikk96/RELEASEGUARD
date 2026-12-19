export const ROLES = Object.freeze({
  ADMIN: 'Admin',
  DEVELOPER: 'Developer',
  VIEWER: 'Viewer',
});

export const ALL_ROLES = Object.values(ROLES);

export const PROJECT_STATUSES = Object.freeze(['Active', 'Maintenance', 'Archived']);

export const ENVIRONMENTS = Object.freeze(['Development', 'Staging', 'Production']);

export const DEPLOYMENT_STATUSES = Object.freeze([
  'Pending',
  'Building',
  'Testing',
  'Staging',
  'Production',
  'Failed',
]);

export const DEPLOYMENT_TRANSITIONS = Object.freeze({
  Pending: ['Building', 'Failed'],
  Building: ['Testing', 'Failed'],
  Testing: ['Staging', 'Failed'],
  Staging: ['Production', 'Failed'],
  Production: [],
  Failed: [],
});

export const INCIDENT_SEVERITIES = Object.freeze(['Low', 'Medium', 'High', 'Critical']);

export const INCIDENT_STATUSES = Object.freeze(['Open', 'Investigating', 'Resolved', 'Closed']);

export const UNRESOLVED_INCIDENT_STATUSES = Object.freeze(['Open', 'Investigating']);

export const RISK_POINTS = Object.freeze({
  FAILED_TESTS: 25,
  MISSING_ENV_VARS: 20,
  UNRESOLVED_CRITICAL_INCIDENTS: 25,
  MISSING_ROLLBACK_PLAN: 15,
  CONFIG_INCONSISTENCY: 15,
});

export const RISK_THRESHOLDS = Object.freeze({
  LOW_MAX: 24,
  MEDIUM_MAX: 49,
  HIGH_MAX: 74,
});

export const AUDIT_ACTIONS = Object.freeze([
  'USER_REGISTERED',
  'USER_LOGIN',
  'USER_LOGIN_FAILED',
  'USER_LOGOUT',
  'USER_ROLE_UPDATED',
  'USER_STATUS_UPDATED',
  'PASSWORD_CHANGED',
  'PROFILE_UPDATED',
  'PROJECT_CREATED',
  'PROJECT_UPDATED',
  'PROJECT_DELETED',
  'PROJECT_MEMBER_ADDED',
  'PROJECT_MEMBER_REMOVED',
  'DEPLOYMENT_CREATED',
  'DEPLOYMENT_TRANSITIONED',
  'DEPLOYMENT_LOGS_ADDED',
  'DEPLOYMENT_DELETED',
  'ENV_CONFIG_CREATED',
  'ENV_CONFIG_UPDATED',
  'ENV_CONFIG_DELETED',
  'INCIDENT_CREATED',
  'INCIDENT_UPDATED',
  'INCIDENT_RESOLVED',
  'INCIDENT_DELETED',
  'ROLLBACK_SIMULATED',
]);

export const SECRET_KEY_PATTERN = /(password|secret|token|jwt|cookie|authorization|apikey|api_key|private|credential|hash|passphrase|dsn|mongo_uri|database_url)/i;

export function sanitizeForLog(value, depth = 0) {
  if (depth > 5 || value === null || value === undefined) return value;
  if (typeof value === 'string') return value.length > 500 ? `${value.slice(0, 500)}…` : value;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => sanitizeForLog(item, depth + 1));

  const clean = {};
  for (const [k, v] of Object.entries(value)) {
    if (SECRET_KEY_PATTERN.test(k)) {
      clean[k] = '[REDACTED]';
    } else {
      clean[k] = sanitizeForLog(v, depth + 1);
    }
  }
  return clean;
}
