import { Incident } from '../models/Incident.js';
import { Deployment } from '../models/Deployment.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { UNRESOLVED_INCIDENT_STATUSES } from '../utils/constants.js';
import { buildPaginationMeta } from '../utils/ApiResponse.js';
import { assertProjectAccess, getAccessibleProjectIds } from './projectService.js';
import { logAudit } from './auditService.js';

export async function listIncidents({ user, query }) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const accessibleIds = await getAccessibleProjectIds(user);
  const filter = { project: { $in: accessibleIds } };

  if (query.projectId) {
    const allowed = accessibleIds.some((id) => String(id) === String(query.projectId));
    if (!allowed) {
      return {
        items: [],
        counts: { open: 0, investigating: 0, unresolved: 0, criticalUnresolved: 0 },
        meta: buildPaginationMeta({ page, limit, total: 0 }),
      };
    }
    filter.project = query.projectId;
  }

  if (query.severity) filter.severity = query.severity;
  if (query.status) filter.status = query.status;
  if (query.assignedToId && /^[a-fA-F0-9]{24}$/.test(String(query.assignedToId))) {
    filter.assignedTo = query.assignedToId;
  }
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ title: regex }, { description: regex }, { resolutionNotes: regex }];
  }

  const scopeFilter = { project: filter.project };
  const [items, total, openCount, investigatingCount, criticalUnresolved] = await Promise.all([
    Incident.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('project', 'name status')
      .populate('deployment', 'version environment status')
      .populate('assignedTo', 'name email role')
      .populate('reportedBy', 'name email role')
      .lean(),
    Incident.countDocuments(filter),
    Incident.countDocuments({ ...scopeFilter, status: 'Open' }),
    Incident.countDocuments({ ...scopeFilter, status: 'Investigating' }),
    Incident.countDocuments({
      ...scopeFilter,
      severity: 'Critical',
      status: { $in: UNRESOLVED_INCIDENT_STATUSES },
    }),
  ]);

  return {
    items,
    counts: {
      open: openCount,
      investigating: investigatingCount,
      unresolved: openCount + investigatingCount,
      criticalUnresolved,
    },
    meta: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getIncidentById({ incidentId, user }) {
  const incident = await Incident.findById(incidentId)
    .populate('project', 'name status')
    .populate('deployment', 'version environment status')
    .populate('assignedTo', 'name email role jobTitle')
    .populate('reportedBy', 'name email role jobTitle');

  if (!incident) throw ApiError.notFound('Incident not found');
  await assertProjectAccess(incident.project._id, user);
  return incident;
}

export async function createIncident({ data, user, ipAddress }) {
  const project = await assertProjectAccess(data.projectId, user, { requireWrite: true });

  let deploymentId = null;
  if (data.deploymentId) {
    const dep = await Deployment.findOne({ _id: data.deploymentId, project: project._id });
    if (!dep) {
      throw ApiError.badRequest('Selected deployment does not belong to this project');
    }
    deploymentId = dep._id;
  }

  let assignedToId = null;
  if (data.assignedToId) {
    const assignee = await User.findById(data.assignedToId);
    if (!assignee) {
      throw ApiError.badRequest('Assigned user not found');
    }
    assignedToId = assignee._id;
  }

  const isResolved = ['Resolved', 'Closed'].includes(data.status);
  const incident = await Incident.create({
    title: data.title,
    description: data.description || '',
    severity: data.severity,
    status: data.status || 'Open',
    project: project._id,
    deployment: deploymentId,
    assignedTo: assignedToId,
    reportedBy: user._id,
    resolutionNotes: data.resolutionNotes || '',
    resolvedAt: isResolved ? new Date() : null,
  });

  await logAudit({
    actor: user,
    action: 'INCIDENT_CREATED',
    entityType: 'Incident',
    entityId: incident._id,
    project: project._id,
    summary: `Reported ${incident.severity} incident "${incident.title}" on "${project.name}"`,
    metadata: {
      severity: incident.severity,
      status: incident.status,
      deploymentId: deploymentId ? String(deploymentId) : null,
    },
    ipAddress,
  });

  return Incident.findById(incident._id)
    .populate('project', 'name status')
    .populate('deployment', 'version environment status')
    .populate('assignedTo', 'name email role')
    .populate('reportedBy', 'name email role');
}

export async function updateIncident({ incidentId, data, user, ipAddress }) {
  const incident = await Incident.findById(incidentId);
  if (!incident) throw ApiError.notFound('Incident not found');

  await assertProjectAccess(incident.project, user, { requireWrite: true });

  const previousStatus = incident.status;

  if (data.deploymentId !== undefined) {
    if (data.deploymentId === null) {
      incident.deployment = null;
    } else {
      const dep = await Deployment.findOne({ _id: data.deploymentId, project: incident.project });
      if (!dep) {
        throw ApiError.badRequest('Selected deployment does not belong to this project');
      }
      incident.deployment = dep._id;
    }
  }

  if (data.assignedToId !== undefined) {
    if (data.assignedToId === null) {
      incident.assignedTo = null;
    } else {
      const assignee = await User.findById(data.assignedToId);
      if (!assignee) throw ApiError.badRequest('Assigned user not found');
      incident.assignedTo = assignee._id;
    }
  }

  const fields = ['title', 'description', 'severity', 'status', 'resolutionNotes'];
  for (const field of fields) {
    if (data[field] !== undefined) incident[field] = data[field];
  }

  const becameResolved =
    !['Resolved', 'Closed'].includes(previousStatus) &&
    ['Resolved', 'Closed'].includes(incident.status);
  const becameUnresolved =
    ['Resolved', 'Closed'].includes(previousStatus) &&
    ['Open', 'Investigating'].includes(incident.status);

  if (becameResolved) {
    incident.resolvedAt = new Date();
  } else if (becameUnresolved) {
    incident.resolvedAt = null;
  }

  await incident.save();

  await logAudit({
    actor: user,
    action: becameResolved ? 'INCIDENT_RESOLVED' : 'INCIDENT_UPDATED',
    entityType: 'Incident',
    entityId: incident._id,
    project: incident.project,
    summary: becameResolved
      ? `Resolved incident "${incident.title}" (${incident.status})`
      : `Updated incident "${incident.title}"`,
    metadata: {
      previousStatus,
      status: incident.status,
      severity: incident.severity,
    },
    ipAddress,
  });

  return Incident.findById(incident._id)
    .populate('project', 'name status')
    .populate('deployment', 'version environment status')
    .populate('assignedTo', 'name email role')
    .populate('reportedBy', 'name email role');
}

export async function deleteIncident({ incidentId, user, ipAddress }) {
  const incident = await Incident.findById(incidentId);
  if (!incident) throw ApiError.notFound('Incident not found');

  await assertProjectAccess(incident.project, user, { requireWrite: true });

  const { title, project, severity } = incident;
  await Incident.deleteOne({ _id: incident._id });

  await logAudit({
    actor: user,
    action: 'INCIDENT_DELETED',
    entityType: 'Incident',
    entityId: incidentId,
    project,
    summary: `Deleted incident "${title}"`,
    metadata: { severity },
    ipAddress,
  });

  return { deletedId: String(incidentId) };
}
