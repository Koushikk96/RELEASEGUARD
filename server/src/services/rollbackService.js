import { Deployment } from '../models/Deployment.js';
import { Incident } from '../models/Incident.js';
import { RollbackSimulation } from '../models/RollbackSimulation.js';
import { ApiError } from '../utils/ApiError.js';
import { UNRESOLVED_INCIDENT_STATUSES } from '../utils/constants.js';
import { buildPaginationMeta } from '../utils/ApiResponse.js';
import { assertProjectAccess, getAccessibleProjectIds } from './projectService.js';
import { assessDeploymentRisk } from './riskEngine.js';
import { logAudit } from './auditService.js';

export async function findLastSuccessfulDeployment({ projectId, environment, excludeId }) {
  return Deployment.findOne({
    project: projectId,
    environment,
    status: 'Production',
    _id: { $ne: excludeId },
  })
    .sort({ completedAt: -1, createdAt: -1 })
    .populate('triggeredBy', 'name email role');
}

export async function previewRollback({ projectId, deploymentId, user }) {
  const project = await assertProjectAccess(projectId, user);
  const source = await Deployment.findOne({ _id: deploymentId, project: project._id }).populate(
    'triggeredBy',
    'name email role'
  );
  if (!source) {
    throw ApiError.notFound('Deployment not found for this project');
  }

  const [target, sourceRisk, relatedIncidents] = await Promise.all([
    findLastSuccessfulDeployment({
      projectId: project._id,
      environment: source.environment,
      excludeId: source._id,
    }),
    assessDeploymentRisk(source),
    Incident.find({
      project: project._id,
      deployment: source._id,
      status: { $in: UNRESOLVED_INCIDENT_STATUSES },
    })
      .select('title severity status')
      .lean(),
  ]);

  const targetRisk = target ? await assessDeploymentRisk(target) : null;

  return {
    isSimulation: true,
    disclaimer:
      'Simulation only — RELEASEGUARD does not connect to or mutate real production infrastructure.',
    project: { _id: project._id, name: project.name },
    sourceDeployment: {
      ...source.toJSON(),
      risk: sourceRisk,
    },
    targetFound: Boolean(target),
    targetDeployment: target
      ? {
          ...target.toJSON(),
          risk: targetRisk,
        }
      : null,
    activeIncidentsOnSource: relatedIncidents,
    warnings: [
      ...(!source.hasRollbackPlan
        ? ['Source deployment did not have a documented rollback plan attached.']
        : []),
      ...(!target
        ? [
            `No previous successful Production deployment found in ${source.environment} to roll back to.`,
          ]
        : []),
      ...(relatedIncidents.some((i) => i.severity === 'Critical')
        ? ['Active critical incident(s) are linked to the source deployment.']
        : []),
    ],
  };
}

export async function simulateRollback({ projectId, deploymentId, reason, notes, user, ipAddress }) {
  const project = await assertProjectAccess(projectId, user, { requireWrite: true });
  const source = await Deployment.findOne({ _id: deploymentId, project: project._id });
  if (!source) {
    throw ApiError.notFound('Source deployment not found for this project');
  }

  const target = await findLastSuccessfulDeployment({
    projectId: project._id,
    environment: source.environment,
    excludeId: source._id,
  });

  if (!target) {
    throw ApiError.conflict(
      `No previous successful Production deployment exists in ${source.environment} for "${project.name}" to simulate a rollback target.`,
      null,
      'NO_ROLLBACK_TARGET'
    );
  }

  const [sourceRisk, targetRisk, openIncidents] = await Promise.all([
    assessDeploymentRisk(source),
    assessDeploymentRisk(target),
    Incident.countDocuments({
      project: project._id,
      status: { $in: UNRESOLVED_INCIDENT_STATUSES },
    }),
  ]);

  const now = new Date();
  const hasWarnings = !source.hasRollbackPlan || targetRisk.score >= 50 || openIncidents > 0;

  const steps = [
    {
      order: 1,
      title: 'Validate source and target release metadata',
      status: 'Passed',
      detail: `Confirmed transition plan from ${source.version} (${source.commitHash.slice(0, 7)}) to ${target.version} (${target.commitHash.slice(0, 7)}) in ${source.environment}.`,
      timestamp: new Date(now.getTime()),
    },
    {
      order: 2,
      title: 'Verify rollback procedure readiness',
      status: source.hasRollbackPlan ? 'Passed' : 'Warning',
      detail: source.hasRollbackPlan
        ? 'Rollback procedure is documented on the source deployment.'
        : 'Source deployment lacked a documented rollback plan; manual verification advised.',
      timestamp: new Date(now.getTime() + 100),
    },
    {
      order: 3,
      title: 'Check target deployment baseline risk',
      status: targetRisk.score < 50 ? 'Passed' : 'Warning',
      detail: `Target version ${target.version} evaluates to risk score ${targetRisk.score} (${targetRisk.classification}).`,
      timestamp: new Date(now.getTime() + 200),
    },
    {
      order: 4,
      title: 'Simulate traffic cutover & artifact verification',
      status: 'Passed',
      detail: 'Dry-run simulation completed. No live servers, containers, or DNS routes were modified.',
      timestamp: new Date(now.getTime() + 300),
    },
  ];

  const simulation = await RollbackSimulation.create({
    project: project._id,
    sourceDeployment: source._id,
    targetDeployment: target._id,
    environment: source.environment,
    fromVersion: source.version,
    targetVersion: target.version,
    reason,
    notes: notes || '',
    initiatedBy: user._id,
    status: hasWarnings ? 'CompletedWithWarnings' : 'Simulated',
    isSimulation: true,
    riskDelta: {
      sourceScore: sourceRisk.score,
      targetScore: targetRisk.score,
    },
    steps,
  });

  await logAudit({
    actor: user,
    action: 'ROLLBACK_SIMULATED',
    entityType: 'RollbackSimulation',
    entityId: simulation._id,
    project: project._id,
    summary: `Simulated rollback on "${project.name}" (${source.environment}): ${source.version} → ${target.version}`,
    metadata: {
      isSimulation: true,
      environment: source.environment,
      fromVersion: source.version,
      targetVersion: target.version,
      status: simulation.status,
      reason,
    },
    ipAddress,
  });

  return RollbackSimulation.findById(simulation._id)
    .populate('project', 'name status')
    .populate('sourceDeployment', 'version branch commitHash status environment')
    .populate('targetDeployment', 'version branch commitHash status environment completedAt')
    .populate('initiatedBy', 'name email role');
}

export async function listRollbackSimulations({ user, query }) {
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
  if (query.environment) filter.environment = query.environment;

  const [items, total] = await Promise.all([
    RollbackSimulation.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('project', 'name status')
      .populate('sourceDeployment', 'version branch commitHash status environment')
      .populate('targetDeployment', 'version branch commitHash status environment completedAt')
      .populate('initiatedBy', 'name email role')
      .lean(),
    RollbackSimulation.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
}
