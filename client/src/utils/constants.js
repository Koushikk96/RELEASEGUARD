export const ENVIRONMENTS = ['Development', 'Staging', 'Production'];

export const DEPLOYMENT_STATUSES = [
  'Pending',
  'Building',
  'Testing',
  'Staging',
  'Production',
  'Failed',
];

export const DEPLOYMENT_PIPELINE_STAGES = [
  'Pending',
  'Building',
  'Testing',
  'Staging',
  'Production',
];

export const PROJECT_STATUSES = ['Active', 'Maintenance', 'Archived'];

export const INCIDENT_SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];

export const INCIDENT_STATUSES = ['Open', 'Investigating', 'Resolved', 'Closed'];

export const ROLES = ['Admin', 'Developer', 'Viewer'];

export const RISK_COLORS = {
  LOW: '#10b981',
  MEDIUM: '#f59e0b',
  HIGH: '#f97316',
  CRITICAL: '#ef4444',
};

export const SEVERITY_COLORS = {
  Low: '#64748b',
  Medium: '#f59e0b',
  High: '#f97316',
  Critical: '#ef4444',
};

export const AUDIT_ACTIONS = [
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
];
