import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { User } from '../models/User.js';
import { Project } from '../models/Project.js';
import { Deployment } from '../models/Deployment.js';
import { EnvironmentConfig } from '../models/EnvironmentConfig.js';
import { Incident } from '../models/Incident.js';
import { RollbackSimulation } from '../models/RollbackSimulation.js';
import { AuditLog } from '../models/AuditLog.js';
import { env } from '../config/env.js';
import { fingerprintSecret } from '../utils/crypto.js';
import { assessDeploymentRisk } from './riskEngine.js';

function daysAgo(days, hoursOffset = 0) {
  return new Date(Date.now() - (days * 24 + hoursOffset) * 60 * 60 * 1000);
}

/**
 * Seeds a realistic enterprise dataset for local demos / evaluation.
 * Credentials are read from environment variables or generated ephemerally if absent.
 */
export async function seedDemoData({ reset = false } = {}) {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !reset) {
    return { skipped: true, reason: 'Database already contains user records' };
  }

  if (reset) {
    await Promise.all([
      User.deleteMany({}),
      Project.deleteMany({}),
      Deployment.deleteMany({}),
      EnvironmentConfig.deleteMany({}),
      Incident.deleteMany({}),
      RollbackSimulation.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);
  }

  const adminPass = process.env.SEED_ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url');
  const devPass = process.env.SEED_DEV_PASSWORD || crypto.randomBytes(12).toString('base64url');
  const viewerPass = process.env.SEED_VIEWER_PASSWORD || crypto.randomBytes(12).toString('base64url');

  const [adminHash, devHash, viewerHash] = await Promise.all([
    bcrypt.hash(adminPass, env.BCRYPT_ROUNDS),
    bcrypt.hash(devPass, env.BCRYPT_ROUNDS),
    bcrypt.hash(viewerPass, env.BCRYPT_ROUNDS),
  ]);

  const [admin, dev, viewer] = await User.insertMany([
    {
      name: 'Maya Patel',
      email: process.env.SEED_ADMIN_EMAIL || 'admin@releaseguard.local',
      passwordHash: adminHash,
      role: 'Admin',
      jobTitle: 'VP of Reliability Engineering',
      lastLoginAt: daysAgo(0, 1),
    },
    {
      name: 'Liam Carter',
      email: process.env.SEED_DEV_EMAIL || 'developer@releaseguard.local',
      passwordHash: devHash,
      role: 'Developer',
      jobTitle: 'Senior Platform Engineer',
      lastLoginAt: daysAgo(0, 3),
    },
    {
      name: 'Elena Brooks',
      email: process.env.SEED_VIEWER_EMAIL || 'viewer@releaseguard.local',
      passwordHash: viewerHash,
      role: 'Viewer',
      jobTitle: 'Release Auditor',
      lastLoginAt: daysAgo(1, 2),
    },
  ]);

  const [payments, checkout, identity, analytics] = await Project.insertMany([
    {
      name: 'Payments Gateway API',
      description: 'Core settlement service handling card authorizations, webhook retries, and ledger reconciliation.',
      repositoryUrl: 'https://github.com/releaseguard-demo/payments-gateway',
      techStack: ['Node.js', 'Express', 'MongoDB', 'Redis'],
      owner: admin._id,
      members: [{ user: dev._id }, { user: viewer._id }],
      status: 'Active',
    },
    {
      name: 'Customer Checkout Web',
      description: 'High-conversion React storefront checkout experience with multi-currency support.',
      repositoryUrl: 'https://github.com/releaseguard-demo/checkout-web',
      techStack: ['React', 'Vite', 'Tailwind CSS', 'TypeScript'],
      owner: dev._id,
      members: [{ user: viewer._id }],
      status: 'Active',
    },
    {
      name: 'Identity & SSO Service',
      description: 'OAuth2/OIDC token broker, RBAC policy evaluator, and session revocation service.',
      repositoryUrl: 'https://github.com/releaseguard-demo/identity-sso',
      techStack: ['Node.js', 'MongoDB', 'JWT', 'Docker'],
      owner: admin._id,
      members: [{ user: dev._id }],
      status: 'Active',
    },
    {
      name: 'Telemetry Ingestion Pipeline',
      description: 'Event batch processor aggregating deployment SLO metrics and latency histograms.',
      repositoryUrl: 'https://github.com/releaseguard-demo/telemetry-pipeline',
      techStack: ['Node.js', 'Kafka', 'ClickHouse'],
      owner: dev._id,
      members: [{ user: admin._id }, { user: viewer._id }],
      status: 'Maintenance',
    },
  ]);

  // Environment configs illustrating matched keys, masked secrets, missing required keys, and drift
  const envEntries = [
    // Payments Gateway: missing REDIS_URL in Production (required -> +20), FEATURE_FLAG drift (+15)
    ...['Development', 'Staging', 'Production'].map((environment) => ({
      project: payments._id,
      environment,
      key: 'API_URL',
      isSecret: false,
      required: true,
      plainValue:
        environment === 'Production'
          ? 'https://api.payments.example.com'
          : environment === 'Staging'
            ? 'https://api.payments.example.com'
            : 'https://api.payments.example.com',
      description: 'Upstream settlement endpoint',
      updatedBy: admin._id,
    })),
    ...['Development', 'Staging', 'Production'].map((environment) => ({
      project: payments._id,
      environment,
      key: 'JWT_SECRET',
      isSecret: true,
      required: true,
      secretFingerprint: fingerprintSecret('demo-jwt-shared-key'),
      description: 'HMAC signing secret for internal service tokens',
      updatedBy: admin._id,
    })),
    ...['Development', 'Staging'].map((environment) => ({
      project: payments._id,
      environment,
      key: 'REDIS_URL',
      isSecret: true,
      required: true,
      secretFingerprint: fingerprintSecret('demo-redis-connection'),
      description: 'Idempotency lock cache connection URI',
      updatedBy: dev._id,
    })),
    {
      project: payments._id,
      environment: 'Development',
      key: 'RETRY_BACKOFF_MODE',
      isSecret: false,
      required: false,
      plainValue: 'Linear',
      updatedBy: dev._id,
    },
    {
      project: payments._id,
      environment: 'Staging',
      key: 'RETRY_BACKOFF_MODE',
      isSecret: false,
      required: false,
      plainValue: 'Exponential',
      updatedBy: dev._id,
    },
    {
      project: payments._id,
      environment: 'Production',
      key: 'RETRY_BACKOFF_MODE',
      isSecret: false,
      required: false,
      plainValue: 'Exponential',
      updatedBy: admin._id,
    },
    // Checkout Web: clean config (all consistent -> 0 config risk!)
    ...['Development', 'Staging', 'Production'].map((environment) => ({
      project: checkout._id,
      environment,
      key: 'CDN_REGION',
      isSecret: false,
      required: true,
      plainValue: 'us-east-1',
      updatedBy: dev._id,
    })),
    ...['Development', 'Staging', 'Production'].map((environment) => ({
      project: checkout._id,
      environment,
      key: 'STRIPE_PUBLIC_KEY',
      isSecret: true,
      required: true,
      secretFingerprint: fingerprintSecret('demo-stripe-pub'),
      updatedBy: dev._id,
    })),
    // Identity SSO: drifting secret across Production vs Staging
    {
      project: identity._id,
      environment: 'Development',
      key: 'OIDC_SIGNING_KEY',
      isSecret: true,
      required: true,
      secretFingerprint: fingerprintSecret('demo-oidc-dev'),
      updatedBy: admin._id,
    },
    {
      project: identity._id,
      environment: 'Staging',
      key: 'OIDC_SIGNING_KEY',
      isSecret: true,
      required: true,
      secretFingerprint: fingerprintSecret('demo-oidc-dev'),
      updatedBy: admin._id,
    },
    {
      project: identity._id,
      environment: 'Production',
      key: 'OIDC_SIGNING_KEY',
      isSecret: true,
      required: true,
      secretFingerprint: fingerprintSecret('demo-oidc-prod-rotated'),
      updatedBy: admin._id,
    },
    ...['Development', 'Staging', 'Production'].map((environment) => ({
      project: identity._id,
      environment,
      key: 'SESSION_TTL_MIN',
      isSecret: false,
      required: true,
      plainValue: '60',
      updatedBy: admin._id,
    })),
  ];

  await EnvironmentConfig.insertMany(envEntries);

  const mkHistory = (statuses, actor, startDaysAgo) =>
    statuses.map((status, idx) => ({
      fromStatus: idx === 0 ? null : statuses[idx - 1],
      toStatus: status,
      changedBy: actor._id,
      timestamp: daysAgo(startDaysAgo, Math.max(0, statuses.length - idx)),
      note: idx === 0 ? 'Deployment initialized' : `Advanced to ${status}`,
    }));

  const depDefs = [
    {
      project: payments._id,
      version: 'v4.1.0',
      branch: 'main',
      commitHash: 'a31c9ef2b4d8',
      environment: 'Production',
      status: 'Production',
      triggeredBy: admin._id,
      hasRollbackPlan: true,
      rollbackPlanNotes: 'Revert container digest to v4.0.2 and flush idempotency cache.',
      releaseNotes: 'Added Visa 3DS2 fallback handling and improved webhook latency.',
      testResults: { passed: 184, failed: 0, skipped: 2, total: 186, durationMs: 42100, summary: 'All suites green' },
      history: mkHistory(['Pending', 'Building', 'Testing', 'Staging', 'Production'], admin, 18),
      createdAt: daysAgo(18, 4),
      completedAt: daysAgo(18, 1),
    },
    {
      project: payments._id,
      version: 'v4.1.1',
      branch: 'release/4.1.1',
      commitHash: 'b98e12a4f7c1',
      environment: 'Production',
      status: 'Production',
      triggeredBy: dev._id,
      hasRollbackPlan: true,
      rollbackPlanNotes: 'Fallback to v4.1.0 via blue/green swap.',
      releaseNotes: 'Patch release resolving decimal rounding on EUR refunds.',
      testResults: { passed: 192, failed: 0, skipped: 1, total: 193, durationMs: 39400, summary: 'All suites green' },
      history: mkHistory(['Pending', 'Building', 'Testing', 'Staging', 'Production'], dev, 11),
      createdAt: daysAgo(11, 3),
      completedAt: daysAgo(11, 1),
    },
    {
      project: payments._id,
      version: 'v4.2.0-rc1',
      branch: 'release/4.2',
      commitHash: 'd42f88c1a019',
      environment: 'Production',
      status: 'Failed',
      triggeredBy: dev._id,
      hasRollbackPlan: false,
      releaseNotes: 'Ledger batch settlement v2 migration.',
      testResults: { passed: 175, failed: 7, skipped: 0, total: 182, durationMs: 51200, summary: '7 integration tests failed' },
      history: mkHistory(['Pending', 'Building', 'Testing', 'Failed'], dev, 5),
      createdAt: daysAgo(5, 6),
      completedAt: daysAgo(5, 4),
    },
    {
      project: payments._id,
      version: 'v4.2.0-rc2',
      branch: 'release/4.2',
      commitHash: 'e71a904bc3d2',
      environment: 'Production',
      status: 'Staging',
      triggeredBy: dev._id,
      hasRollbackPlan: false,
      releaseNotes: 'Fixes retry deadlock during ledger reconciliation.',
      testResults: { passed: 180, failed: 3, skipped: 0, total: 183, durationMs: 44800, summary: '3 regression tests failing' },
      history: mkHistory(['Pending', 'Building', 'Testing', 'Staging'], dev, 1),
      createdAt: daysAgo(1, 5),
    },
    {
      project: checkout._id,
      version: 'v2.8.0',
      branch: 'main',
      commitHash: 'f018ab45e9d3',
      environment: 'Production',
      status: 'Production',
      triggeredBy: dev._id,
      hasRollbackPlan: true,
      rollbackPlanNotes: 'Instant CDN alias revert to build 20261202.',
      releaseNotes: 'Express checkout accessibility improvements.',
      testResults: { passed: 124, failed: 0, skipped: 0, total: 124, durationMs: 28100, summary: 'All tests passed' },
      history: mkHistory(['Pending', 'Building', 'Testing', 'Staging', 'Production'], dev, 14),
      createdAt: daysAgo(14, 3),
      completedAt: daysAgo(14, 1),
    },
    {
      project: checkout._id,
      version: 'v2.9.0',
      branch: 'main',
      commitHash: 'c294f01b8e21',
      environment: 'Staging',
      status: 'Testing',
      triggeredBy: dev._id,
      hasRollbackPlan: true,
      rollbackPlanNotes: 'Re-point staging ingress to v2.8.0.',
      releaseNotes: 'Updated promo code validation UX and error banners.',
      testResults: { passed: 131, failed: 0, skipped: 2, total: 133, durationMs: 31000, summary: 'Zero regressions' },
      history: mkHistory(['Pending', 'Building', 'Testing'], dev, 2),
      createdAt: daysAgo(2, 2),
    },
    {
      project: checkout._id,
      version: 'v2.9.1-dev',
      branch: 'feat/saved-addresses',
      commitHash: '91bc47de2014',
      environment: 'Development',
      status: 'Building',
      triggeredBy: dev._id,
      hasRollbackPlan: true,
      releaseNotes: 'Preview build for saved address selector.',
      testResults: { passed: 64, failed: 0, skipped: 0, total: 64, durationMs: 14500 },
      history: mkHistory(['Pending', 'Building'], dev, 0),
      createdAt: daysAgo(0, 6),
    },
    {
      project: identity._id,
      version: 'v3.4.0',
      branch: 'main',
      commitHash: '4e52a19d7b60',
      environment: 'Production',
      status: 'Production',
      triggeredBy: admin._id,
      hasRollbackPlan: true,
      rollbackPlanNotes: 'Keep dual OIDC keys active for 24h during revert.',
      releaseNotes: 'Enforced strict tokenVersion checks on password rotation.',
      testResults: { passed: 210, failed: 0, skipped: 0, total: 210, durationMs: 37900 },
      history: mkHistory(['Pending', 'Building', 'Testing', 'Staging', 'Production'], admin, 9),
      createdAt: daysAgo(9, 4),
      completedAt: daysAgo(9, 1),
    },
    {
      project: identity._id,
      version: 'v3.5.0-rc1',
      branch: 'release/3.5',
      commitHash: '7a3d91fe6520',
      environment: 'Production',
      status: 'Pending',
      triggeredBy: admin._id,
      hasRollbackPlan: true,
      rollbackPlanNotes: 'Rollback manifest pinned to v3.4.0 image digest.',
      releaseNotes: 'Adds passkey enrollment endpoints behind feature gate.',
      testResults: { passed: 214, failed: 1, skipped: 0, total: 215, durationMs: 41200, summary: '1 flaky assertion under review' },
      history: mkHistory(['Pending'], admin, 0),
      createdAt: daysAgo(0, 3),
    },
    {
      project: analytics._id,
      version: 'v1.6.2',
      branch: 'main',
      commitHash: '3b7e02ac81f4',
      environment: 'Staging',
      status: 'Failed',
      triggeredBy: dev._id,
      hasRollbackPlan: false,
      releaseNotes: 'Batch partition compaction optimization.',
      testResults: { passed: 88, failed: 4, skipped: 1, total: 93, durationMs: 29400 },
      history: mkHistory(['Pending', 'Building', 'Testing', 'Failed'], dev, 4),
      createdAt: daysAgo(4, 3),
      completedAt: daysAgo(4, 1),
    },
    {
      project: analytics._id,
      version: 'v1.6.1',
      branch: 'main',
      commitHash: '8d19e4fb02a7',
      environment: 'Production',
      status: 'Production',
      triggeredBy: admin._id,
      hasRollbackPlan: true,
      rollbackPlanNotes: 'Drain consumer group and switch back to v1.6.0.',
      releaseNotes: 'Backpressure tuning for peak hour bursts.',
      testResults: { passed: 90, failed: 0, skipped: 0, total: 90, durationMs: 26800 },
      history: mkHistory(['Pending', 'Building', 'Testing', 'Staging', 'Production'], admin, 21),
      createdAt: daysAgo(21, 2),
      completedAt: daysAgo(21, 1),
    },
  ];

  const deployments = [];
  for (const def of depDefs) {
    const dep = await Deployment.create({
      ...def,
      buildLogs: def.history.map((h) => ({
        timestamp: h.timestamp,
        level: h.toStatus === 'Failed' ? 'error' : 'info',
        stage: h.toStatus,
        message: `${def.version} entered ${h.toStatus} stage (${def.branch}@${def.commitHash.slice(0, 7)})`,
      })),
    });
    deployments.push(dep);
  }

  const payProdOld = deployments[1]; // v4.1.1 Production
  const payFailed = deployments[2]; // v4.2.0-rc1 Failed
  const payStaging = deployments[3]; // v4.2.0-rc2 Staging
  const analyticsFailed = deployments[9];

  await Incident.insertMany([
    {
      title: 'Webhook retry queue timeout on EU settlement shards',
      description: 'Elevated p99 latency observed on Redis lock acquisition during peak settlement bursts.',
      severity: 'Critical',
      status: 'Investigating',
      project: payments._id,
      deployment: payStaging._id,
      assignedTo: admin._id,
      reportedBy: dev._id,
      createdAt: daysAgo(1, 2),
    },
    {
      title: 'Ledger batch settlement deadlock in v4.2.0-rc1',
      description: 'Two concurrent reconciliation workers triggered write conflicts during integration verification.',
      severity: 'High',
      status: 'Open',
      project: payments._id,
      deployment: payFailed._id,
      assignedTo: dev._id,
      reportedBy: dev._id,
      createdAt: daysAgo(4, 5),
    },
    {
      title: 'ClickHouse partition lag spike during staging soak',
      description: 'Staging ingestion consumer fell 12 minutes behind after compaction job restart.',
      severity: 'Medium',
      status: 'Open',
      project: analytics._id,
      deployment: analyticsFailed._id,
      assignedTo: dev._id,
      reportedBy: admin._id,
      createdAt: daysAgo(3, 4),
    },
    {
      title: 'Minor coupon badge alignment shift on mobile viewport',
      description: 'Visual offset noticed on Safari iOS below 375px width.',
      severity: 'Low',
      status: 'Resolved',
      project: checkout._id,
      assignedTo: dev._id,
      reportedBy: viewer._id,
      resolutionNotes: 'Updated flex-wrap container spacing in v2.8.0.',
      resolvedAt: daysAgo(12, 1),
      createdAt: daysAgo(15, 2),
    },
    {
      title: 'Rotated OIDC signing key mismatch warning',
      description: 'Staging still references prior signing key fingerprint after Production rotation.',
      severity: 'High',
      status: 'Investigating',
      project: identity._id,
      assignedTo: admin._id,
      reportedBy: admin._id,
      createdAt: daysAgo(2, 1),
    },
  ]);

  // Compute and cache risk snapshots for seeded deployments
  for (const dep of deployments) {
    await assessDeploymentRisk(dep, { persistSnapshot: true });
  }

  await RollbackSimulation.create({
    project: payments._id,
    sourceDeployment: payFailed._id,
    targetDeployment: payProdOld._id,
    environment: 'Production',
    fromVersion: payFailed.version,
    targetVersion: payProdOld.version,
    reason: 'Dry-run verification after integration test failure in v4.2.0-rc1',
    notes: 'Verified v4.1.1 remains healthy and ready as fallback baseline.',
    initiatedBy: admin._id,
    status: 'CompletedWithWarnings',
    isSimulation: true,
    riskDelta: { sourceScore: 100, targetScore: 60 },
    steps: [
      { order: 1, title: 'Validate source and target release metadata', status: 'Passed', detail: 'Confirmed v4.2.0-rc1 → v4.1.1.', timestamp: daysAgo(4, 3) },
      { order: 2, title: 'Verify rollback procedure readiness', status: 'Warning', detail: 'Source deployment lacked a rollback plan.', timestamp: daysAgo(4, 3) },
      { order: 3, title: 'Check target deployment baseline risk', status: 'Warning', detail: 'Target carries active project risk factors.', timestamp: daysAgo(4, 3) },
      { order: 4, title: 'Simulate traffic cutover & artifact verification', status: 'Passed', detail: 'Dry-run complete. No real infrastructure modified.', timestamp: daysAgo(4, 3) },
    ],
    createdAt: daysAgo(4, 3),
  });

  await AuditLog.insertMany([
    {
      actor: admin._id,
      actorName: admin.name,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'PROJECT_CREATED',
      entityType: 'Project',
      entityId: String(payments._id),
      project: payments._id,
      summary: 'Created project "Payments Gateway API"',
      createdAt: daysAgo(25),
    },
    {
      actor: dev._id,
      actorName: dev.name,
      actorEmail: dev.email,
      actorRole: dev.role,
      action: 'DEPLOYMENT_TRANSITIONED',
      entityType: 'Deployment',
      entityId: String(payStaging._id),
      project: payments._id,
      summary: 'Transitioned v4.2.0-rc2 from Testing to Staging',
      metadata: { fromStatus: 'Testing', toStatus: 'Staging' },
      createdAt: daysAgo(1, 3),
    },
    {
      actor: dev._id,
      actorName: dev.name,
      actorEmail: dev.email,
      actorRole: dev.role,
      action: 'INCIDENT_CREATED',
      entityType: 'Incident',
      project: payments._id,
      summary: 'Reported Critical incident "Webhook retry queue timeout on EU settlement shards"',
      metadata: { severity: 'Critical' },
      createdAt: daysAgo(1, 2),
    },
    {
      actor: admin._id,
      actorName: admin.name,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'ROLLBACK_SIMULATED',
      entityType: 'RollbackSimulation',
      project: payments._id,
      summary: 'Simulated rollback on "Payments Gateway API" (Production): v4.2.0-rc1 → v4.1.1',
      metadata: { isSimulation: true },
      createdAt: daysAgo(4, 3),
    },
  ]);

  return {
    skipped: false,
    credentials: {
      admin: { email: admin.email, password: adminPass },
      developer: { email: dev.email, password: devPass },
      viewer: { email: viewer.email, password: viewerPass },
    },
  };
}
