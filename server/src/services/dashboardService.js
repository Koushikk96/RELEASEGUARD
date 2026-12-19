import { Project } from '../models/Project.js';
import { Deployment } from '../models/Deployment.js';
import { Incident } from '../models/Incident.js';
import {
  ENVIRONMENTS,
  INCIDENT_SEVERITIES,
  UNRESOLVED_INCIDENT_STATUSES,
} from '../utils/constants.js';
import { getAccessibleProjectIds } from './projectService.js';
import { evaluateDeploymentsBatch } from './riskEngine.js';

function resolveDateCutoff(range) {
  const now = Date.now();
  switch (range) {
    case '7d':
      return new Date(now - 7 * 24 * 60 * 60 * 1000);
    case '30d':
      return new Date(now - 30 * 24 * 60 * 60 * 1000);
    case '90d':
      return new Date(now - 90 * 24 * 60 * 60 * 1000);
    case 'all':
    default:
      return null;
  }
}

export async function getDashboardSummary({ user, range = '30d', projectId = null }) {
  const accessibleIds = await getAccessibleProjectIds(user);
  let scopedProjectIds = accessibleIds;

  if (projectId) {
    const allowed = accessibleIds.some((id) => String(id) === String(projectId));
    scopedProjectIds = allowed ? [projectId] : [];
  }

  const cutoff = resolveDateCutoff(range);
  const depFilter = { project: { $in: scopedProjectIds } };
  const incFilter = { project: { $in: scopedProjectIds } };
  if (cutoff) {
    depFilter.createdAt = { $gte: cutoff };
  }

  const [projects, deployments, incidents] = scopedProjectIds.length
    ? await Promise.all([
        Project.find({ _id: { $in: scopedProjectIds } })
          .sort({ updatedAt: -1 })
          .populate('owner', 'name email')
          .lean(),
        Deployment.find(depFilter)
          .sort({ createdAt: -1 })
          .populate('project', 'name status')
          .populate('triggeredBy', 'name email role')
          .lean(),
        Incident.find(incFilter)
          .sort({ createdAt: -1 })
          .populate('project', 'name status')
          .populate('deployment', 'version environment status')
          .populate('assignedTo', 'name email')
          .lean(),
      ])
    : [[], [], []];

  const evaluatedDeployments = await evaluateDeploymentsBatch(deployments);

  const totalProjects = projects.length;
  const totalDeployments = evaluatedDeployments.length;
  const successfulDeployments = evaluatedDeployments.filter((d) => d.status === 'Production').length;
  const failedDeployments = evaluatedDeployments.filter((d) => d.status === 'Failed').length;
  const inProgressDeployments = totalDeployments - successfulDeployments - failedDeployments;

  const completedCount = successfulDeployments + failedDeployments;
  const deploymentSuccessRate =
    completedCount > 0 ? Math.round((successfulDeployments / completedCount) * 1000) / 10 : null;

  const activeIncidentsList = incidents.filter((i) =>
    UNRESOLVED_INCIDENT_STATUSES.includes(i.status)
  );
  const activeIncidents = activeIncidentsList.length;
  const criticalIncidents = activeIncidentsList.filter((i) => i.severity === 'Critical').length;

  const averageRiskScore =
    totalDeployments > 0
      ? Math.round(
          evaluatedDeployments.reduce((sum, d) => sum + (d.risk?.score ?? 0), 0) / totalDeployments
        )
      : 0;

  // Daily deployment activity series
  const activityBuckets = new Map();
  for (const dep of evaluatedDeployments) {
    const dayKey = new Date(dep.createdAt).toISOString().slice(0, 10);
    if (!activityBuckets.has(dayKey)) {
      activityBuckets.set(dayKey, {
        date: dayKey,
        total: 0,
        successful: 0,
        failed: 0,
        inProgress: 0,
      });
    }
    const bucket = activityBuckets.get(dayKey);
    bucket.total += 1;
    if (dep.status === 'Production') bucket.successful += 1;
    else if (dep.status === 'Failed') bucket.failed += 1;
    else bucket.inProgress += 1;
  }
  const deploymentActivityOverTime = Array.from(activityBuckets.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // Risk distribution
  const riskCounts = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
  for (const dep of evaluatedDeployments) {
    const cls = dep.risk?.classification || 'LOW';
    riskCounts[cls] = (riskCounts[cls] || 0) + 1;
  }
  const riskDistribution = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((level) => ({
    level,
    count: riskCounts[level],
  }));

  // Incidents by severity (all incidents in scope)
  const sevCounts = { Low: 0, Medium: 0, High: 0, Critical: 0 };
  const activeSevCounts = { Low: 0, Medium: 0, High: 0, Critical: 0 };
  for (const inc of incidents) {
    sevCounts[inc.severity] = (sevCounts[inc.severity] || 0) + 1;
    if (UNRESOLVED_INCIDENT_STATUSES.includes(inc.status)) {
      activeSevCounts[inc.severity] = (activeSevCounts[inc.severity] || 0) + 1;
    }
  }
  const incidentsBySeverity = INCIDENT_SEVERITIES.map((severity) => ({
    severity,
    count: sevCounts[severity],
    active: activeSevCounts[severity],
  }));

  // Deployments by environment
  const deploymentsByEnvironment = ENVIRONMENTS.map((environment) => {
    const list = evaluatedDeployments.filter((d) => d.environment === environment);
    return {
      environment,
      total: list.length,
      successful: list.filter((d) => d.status === 'Production').length,
      failed: list.filter((d) => d.status === 'Failed').length,
      inProgress: list.filter((d) => !['Production', 'Failed'].includes(d.status)).length,
    };
  });

  // High-risk deployments (HIGH or CRITICAL)
  const highRiskDeployments = evaluatedDeployments
    .filter((d) => ['HIGH', 'CRITICAL'].includes(d.risk?.classification))
    .sort((a, b) => (b.risk?.score ?? 0) - (a.risk?.score ?? 0))
    .slice(0, 5);

  // Project overview table
  const projectOverview = projects.slice(0, 8).map((p) => {
    const pDeps = evaluatedDeployments.filter(
      (d) => String(d.project?._id || d.project) === String(p._id)
    );
    const pOpenIncs = activeIncidentsList.filter(
      (i) => String(i.project?._id || i.project) === String(p._id)
    );
    const avgRisk = pDeps.length
      ? Math.round(pDeps.reduce((s, d) => s + (d.risk?.score ?? 0), 0) / pDeps.length)
      : 0;
    return {
      _id: p._id,
      name: p.name,
      status: p.status,
      owner: p.owner,
      deploymentCount: pDeps.length,
      openIncidents: pOpenIncs.length,
      latestStatus: pDeps[0]?.status || null,
      latestVersion: pDeps[0]?.version || null,
      averageRiskScore: avgRisk,
    };
  });

  return {
    range,
    metrics: {
      totalProjects,
      totalDeployments,
      successfulDeployments,
      failedDeployments,
      inProgressDeployments,
      activeIncidents,
      criticalIncidents,
      averageRiskScore,
      deploymentSuccessRate,
    },
    charts: {
      deploymentActivityOverTime,
      successVsFailed: [
        { name: 'Successful', value: successfulDeployments },
        { name: 'Failed', value: failedDeployments },
        { name: 'In Progress', value: inProgressDeployments },
      ],
      riskDistribution,
      incidentsBySeverity,
      deploymentsByEnvironment,
    },
    recentDeployments: evaluatedDeployments.slice(0, 6),
    recentIncidents: incidents.slice(0, 6),
    highRiskDeployments,
    projectOverview,
  };
}
