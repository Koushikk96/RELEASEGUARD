import { Deployment } from '../models/Deployment.js';
import { ApiError } from '../utils/ApiError.js';
import { DEPLOYMENT_TRANSITIONS } from '../utils/constants.js';
import { buildPaginationMeta } from '../utils/ApiResponse.js';
import { assertProjectAccess, getAccessibleProjectIds } from './projectService.js';
import { assessDeploymentRisk, evaluateDeploymentsBatch } from './riskEngine.js';
import { logAudit } from './auditService.js';

export function isValidTransition(fromStatus, toStatus) {
  const allowed = DEPLOYMENT_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

export async function listDeployments({ user, query }) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const accessibleIds = await getAccessibleProjectIds(user);
  const filter = { project: { $in: accessibleIds } };

  if (query.projectId) {
    const allowed = accessibleIds.some((id) => String(id) === String(query.projectId));
    if (!allowed) {
      return { items: [], meta: buildPaginationMeta({ page, limit, total: 0 }) };
    }
    filter.project = query.projectId;
  }

  if (query.status) filter.status = query.status;
  if (query.environment) filter.environment = query.environment;
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ version: regex }, { branch: regex }, { commitHash: regex }];
  }

  const [deployments, total] = await Promise.all([
    Deployment.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('project', 'name status')
      .populate('triggeredBy', 'name email role')
      .populate('history.changedBy', 'name email role')
      .lean(),
    Deployment.countDocuments(filter),
  ]);

  const enriched = await evaluateDeploymentsBatch(deployments);
  return { items: enriched, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function getDeploymentById({ deploymentId, user }) {
  const deployment = await Deployment.findById(deploymentId)
    .populate('project', 'name status owner members techStack repositoryUrl')
    .populate('triggeredBy', 'name email role jobTitle')
    .populate('history.changedBy', 'name email role');

  if (!deployment) {
    throw ApiError.notFound('Deployment not found');
  }

  await assertProjectAccess(deployment.project._id, user);
  const risk = await assessDeploymentRisk(deployment);

  return {
    ...deployment.toJSON(),
    allowedTransitions: DEPLOYMENT_TRANSITIONS[deployment.status] || [],
    risk,
  };
}

export async function createDeployment({ data, user, ipAddress }) {
  const project = await assertProjectAccess(data.projectId, user, { requireWrite: true });

  const now = new Date();
  const deployment = await Deployment.create({
    project: project._id,
    version: data.version,
    branch: data.branch,
    commitHash: data.commitHash,
    environment: data.environment,
    status: 'Pending', // Lifecycle always begins at Pending.
    triggeredBy: user._id,
    hasRollbackPlan: data.hasRollbackPlan,
    rollbackPlanNotes: data.rollbackPlanNotes || '',
    releaseNotes: data.releaseNotes || '',
    testResults: data.testResults,
    buildLogs: [
      {
        timestamp: now,
        level: 'info',
        stage: 'Pending',
        message:
          data.initialLog ||
          `Deployment ${data.version} queued for ${data.environment} from ${data.branch}@${data.commitHash.slice(0, 7)}.`,
      },
    ],
    history: [
      {
        fromStatus: null,
        toStatus: 'Pending',
        changedBy: user._id,
        timestamp: now,
        note: 'Deployment initialized',
      },
    ],
  });

  const risk = await assessDeploymentRisk(deployment, { persistSnapshot: true });

  await logAudit({
    actor: user,
    action: 'DEPLOYMENT_CREATED',
    entityType: 'Deployment',
    entityId: deployment._id,
    project: project._id,
    summary: `Created deployment ${deployment.version} (${deployment.environment}) for "${project.name}"`,
    metadata: {
      version: deployment.version,
      branch: deployment.branch,
      commitHash: deployment.commitHash,
      environment: deployment.environment,
      riskScore: risk.score,
      riskClassification: risk.classification,
    },
    ipAddress,
  });

  const populated = await Deployment.findById(deployment._id)
    .populate('project', 'name status')
    .populate('triggeredBy', 'name email role')
    .populate('history.changedBy', 'name email role');

  return {
    ...populated.toJSON(),
    allowedTransitions: DEPLOYMENT_TRANSITIONS[populated.status] || [],
    risk,
  };
}

export async function transitionDeployment({ deploymentId, data, user, ipAddress }) {
  const deployment = await Deployment.findById(deploymentId);
  if (!deployment) {
    throw ApiError.notFound('Deployment not found');
  }

  const project = await assertProjectAccess(deployment.project, user, { requireWrite: true });

  const fromStatus = deployment.status;
  const toStatus = data.targetStatus;

  if (!isValidTransition(fromStatus, toStatus)) {
    const allowed = DEPLOYMENT_TRANSITIONS[fromStatus] || [];
    throw ApiError.conflict(
      allowed.length
        ? `Invalid transition from '${fromStatus}' to '${toStatus}'. Allowed next states: ${allowed.join(', ')}.`
        : `Deployment in terminal state '${fromStatus}' cannot transition to '${toStatus}'.`,
      { fromStatus, toStatus, allowedTransitions: allowed },
      'INVALID_LIFECYCLE_TRANSITION'
    );
  }

  const now = new Date();
  deployment.status = toStatus;

  if (data.testResults) {
    deployment.testResults = data.testResults;
  }
  if (typeof data.hasRollbackPlan === 'boolean') {
    deployment.hasRollbackPlan = data.hasRollbackPlan;
  }
  if (data.rollbackPlanNotes !== undefined) {
    deployment.rollbackPlanNotes = data.rollbackPlanNotes;
  }

  deployment.history.push({
    fromStatus,
    toStatus,
    changedBy: user._id,
    timestamp: now,
    note: data.note || `Transitioned from ${fromStatus} to ${toStatus}`,
  });

  const logLevel = toStatus === 'Failed' ? 'error' : 'info';
  deployment.buildLogs.push({
    timestamp: now,
    level: logLevel,
    stage: toStatus,
    message:
      data.logMessage ||
      data.note ||
      `Stage transitioned: ${fromStatus} → ${toStatus}${toStatus === 'Production' ? ' (completed successfully)' : ''}.`,
  });

  if (toStatus === 'Production' || toStatus === 'Failed') {
    deployment.completedAt = now;
  }

  await deployment.save();
  const risk = await assessDeploymentRisk(deployment, { persistSnapshot: true });

  await logAudit({
    actor: user,
    action: 'DEPLOYMENT_TRANSITIONED',
    entityType: 'Deployment',
    entityId: deployment._id,
    project: project._id,
    summary: `Transitioned ${deployment.version} from ${fromStatus} to ${toStatus}`,
    metadata: {
      version: deployment.version,
      environment: deployment.environment,
      fromStatus,
      toStatus,
      note: data.note || '',
      riskScore: risk.score,
    },
    ipAddress,
  });

  const populated = await Deployment.findById(deployment._id)
    .populate('project', 'name status')
    .populate('triggeredBy', 'name email role')
    .populate('history.changedBy', 'name email role');

  return {
    ...populated.toJSON(),
    allowedTransitions: DEPLOYMENT_TRANSITIONS[populated.status] || [],
    risk,
  };
}

export async function updateDeploymentMetadata({ deploymentId, data, user, ipAddress }) {
  const deployment = await Deployment.findById(deploymentId);
  if (!deployment) {
    throw ApiError.notFound('Deployment not found');
  }
  await assertProjectAccess(deployment.project, user, { requireWrite: true });

  if (typeof data.hasRollbackPlan === 'boolean') deployment.hasRollbackPlan = data.hasRollbackPlan;
  if (data.rollbackPlanNotes !== undefined) deployment.rollbackPlanNotes = data.rollbackPlanNotes;
  if (data.releaseNotes !== undefined) deployment.releaseNotes = data.releaseNotes;
  if (data.testResults) deployment.testResults = data.testResults;

  await deployment.save();
  const risk = await assessDeploymentRisk(deployment, { persistSnapshot: true });

  await logAudit({
    actor: user,
    action: 'DEPLOYMENT_LOGS_ADDED',
    entityType: 'Deployment',
    entityId: deployment._id,
    project: deployment.project,
    summary: `Updated readiness details for deployment ${deployment.version}`,
    metadata: {
      hasRollbackPlan: deployment.hasRollbackPlan,
      riskScore: risk.score,
    },
    ipAddress,
  });

  const populated = await Deployment.findById(deployment._id)
    .populate('project', 'name status')
    .populate('triggeredBy', 'name email role')
    .populate('history.changedBy', 'name email role');

  return {
    ...populated.toJSON(),
    allowedTransitions: DEPLOYMENT_TRANSITIONS[populated.status] || [],
    risk,
  };
}

export async function appendDeploymentLog({ deploymentId, data, user, ipAddress }) {
  const deployment = await Deployment.findById(deploymentId);
  if (!deployment) {
    throw ApiError.notFound('Deployment not found');
  }
  await assertProjectAccess(deployment.project, user, { requireWrite: true });

  const entry = {
    timestamp: new Date(),
    level: data.level || 'info',
    stage: data.stage || deployment.status,
    message: data.message,
  };
  deployment.buildLogs.push(entry);
  await deployment.save();

  await logAudit({
    actor: user,
    action: 'DEPLOYMENT_LOGS_ADDED',
    entityType: 'Deployment',
    entityId: deployment._id,
    project: deployment.project,
    summary: `Appended ${entry.level} log entry to deployment ${deployment.version}`,
    metadata: { stage: entry.stage, level: entry.level },
    ipAddress,
  });

  return entry;
}

export async function deleteDeployment({ deploymentId, user, ipAddress }) {
  const deployment = await Deployment.findById(deploymentId);
  if (!deployment) {
    throw ApiError.notFound('Deployment not found');
  }
  await assertProjectAccess(deployment.project, user, { requireWrite: true });

  const { version, environment, project } = deployment;
  await Deployment.deleteOne({ _id: deployment._id });

  await logAudit({
    actor: user,
    action: 'DEPLOYMENT_DELETED',
    entityType: 'Deployment',
    entityId: deploymentId,
    project,
    summary: `Deleted deployment ${version} (${environment})`,
    metadata: { version, environment },
    ipAddress,
  });

  return { deletedId: String(deploymentId) };
}
