import { Project } from '../models/Project.js';
import { Deployment } from '../models/Deployment.js';
import { Incident } from '../models/Incident.js';
import { EnvironmentConfig } from '../models/EnvironmentConfig.js';
import { RollbackSimulation } from '../models/RollbackSimulation.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/constants.js';
import { buildPaginationMeta } from '../utils/ApiResponse.js';
import { logAudit } from './auditService.js';

export function buildProjectAccessFilter(user) {
  if (user.role === ROLES.ADMIN) {
    return {};
  }
  return {
    $or: [{ owner: user._id }, { 'members.user': user._id }],
  };
}

export function canAccessProject(project, user) {
  if (!project || !user) return false;
  if (user.role === ROLES.ADMIN) return true;
  const ownerId = project.owner?._id || project.owner;
  if (String(ownerId) === String(user._id)) return true;
  return (project.members || []).some((m) => String(m.user?._id || m.user) === String(user._id));
}

export function canModifyProject(project, user) {
  if (!user) return false;
  if (user.role === ROLES.ADMIN) return true;
  if (user.role === ROLES.VIEWER) return false;
  return canAccessProject(project, user);
}

export async function getAccessibleProjectIds(user) {
  if (user.role === ROLES.ADMIN) {
    const all = await Project.find({}, { _id: 1 }).lean();
    return all.map((p) => p._id);
  }
  const projects = await Project.find(buildProjectAccessFilter(user), { _id: 1 }).lean();
  return projects.map((p) => p._id);
}

export async function assertProjectAccess(projectId, user, { requireWrite = false } = {}) {
  const project = await Project.findById(projectId)
    .populate('owner', 'name email role jobTitle')
    .populate('members.user', 'name email role jobTitle');

  if (!project) {
    throw ApiError.notFound('Project not found');
  }
  if (!canAccessProject(project, user)) {
    throw ApiError.forbidden('You do not have access to this project');
  }
  if (requireWrite && !canModifyProject(project, user)) {
    throw ApiError.forbidden('Viewers have read-only access and cannot modify project resources');
  }
  return project;
}

export async function listProjects({ user, query }) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = { ...buildProjectAccessFilter(user) };
  if (query.status) filter.status = query.status;
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    const searchCond = [{ name: regex }, { description: regex }, { techStack: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
      delete filter.$or;
    } else {
      filter.$or = searchCond;
    }
  }

  const [projects, total] = await Promise.all([
    Project.find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('owner', 'name email role jobTitle')
      .populate('members.user', 'name email role jobTitle')
      .lean(),
    Project.countDocuments(filter),
  ]);

  const projectIds = projects.map((p) => p._id);

  const [deploymentAgg, incidentAgg] = projectIds.length
    ? await Promise.all([
        Deployment.aggregate([
          { $match: { project: { $in: projectIds } } },
          {
            $group: {
              _id: '$project',
              totalDeployments: { $sum: 1 },
              successfulDeployments: {
                $sum: { $cond: [{ $eq: ['$status', 'Production'] }, 1, 0] },
              },
              failedDeployments: {
                $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] },
              },
              lastDeploymentAt: { $max: '$createdAt' },
            },
          },
        ]),
        Incident.aggregate([
          {
            $match: {
              project: { $in: projectIds },
              status: { $in: ['Open', 'Investigating'] },
            },
          },
          {
            $group: {
              _id: '$project',
              openIncidents: { $sum: 1 },
              criticalIncidents: {
                $sum: { $cond: [{ $eq: ['$severity', 'Critical'] }, 1, 0] },
              },
            },
          },
        ]),
      ])
    : [[], []];

  const depMap = new Map(deploymentAgg.map((d) => [String(d._id), d]));
  const incMap = new Map(incidentAgg.map((i) => [String(i._id), i]));

  const items = projects.map((p) => {
    const dep = depMap.get(String(p._id));
    const inc = incMap.get(String(p._id));
    return {
      ...p,
      stats: {
        totalDeployments: dep?.totalDeployments || 0,
        successfulDeployments: dep?.successfulDeployments || 0,
        failedDeployments: dep?.failedDeployments || 0,
        lastDeploymentAt: dep?.lastDeploymentAt || null,
        openIncidents: inc?.openIncidents || 0,
        criticalIncidents: inc?.criticalIncidents || 0,
      },
    };
  });

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function getProjectDetail({ projectId, user }) {
  const project = await assertProjectAccess(projectId, user);
  const [
    deployments,
    incidents,
    totalDeployments,
    openIncidents,
    envConfigCount,
    rollbackCount,
  ] = await Promise.all([
    Deployment.find({ project: project._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('triggeredBy', 'name email role')
      .lean(),
    Incident.find({ project: project._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('assignedTo', 'name email role')
      .populate('reportedBy', 'name email role')
      .populate('deployment', 'version environment status')
      .lean(),
    Deployment.countDocuments({ project: project._id }),
    Incident.countDocuments({
      project: project._id,
      status: { $in: ['Open', 'Investigating'] },
    }),
    EnvironmentConfig.countDocuments({ project: project._id }),
    RollbackSimulation.countDocuments({ project: project._id }),
  ]);

  return {
    ...project.toJSON(),
    deployments,
    incidents,
    stats: {
      totalDeployments,
      openIncidents,
      envConfigCount,
      rollbackCount,
    },
  };
}

export async function createProject({ data, user, ipAddress }) {
  const project = await Project.create({
    ...data,
    owner: user._id,
    members: [],
  });

  await logAudit({
    actor: user,
    action: 'PROJECT_CREATED',
    entityType: 'Project',
    entityId: project._id,
    project: project._id,
    summary: `Created project "${project.name}"`,
    metadata: { name: project.name, status: project.status, techStack: project.techStack },
    ipAddress,
  });

  return Project.findById(project._id)
    .populate('owner', 'name email role jobTitle')
    .populate('members.user', 'name email role jobTitle');
}

export async function updateProject({ projectId, data, user, ipAddress }) {
  const project = await assertProjectAccess(projectId, user, { requireWrite: true });

  const allowedFields = ['name', 'description', 'repositoryUrl', 'techStack', 'status'];
  const changes = {};
  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      project[field] = data[field];
      changes[field] = data[field];
    }
  }
  await project.save();

  await logAudit({
    actor: user,
    action: 'PROJECT_UPDATED',
    entityType: 'Project',
    entityId: project._id,
    project: project._id,
    summary: `Updated project "${project.name}"`,
    metadata: { changes },
    ipAddress,
  });

  return Project.findById(project._id)
    .populate('owner', 'name email role jobTitle')
    .populate('members.user', 'name email role jobTitle');
}

export async function deleteProject({ projectId, user, ipAddress }) {
  const project = await assertProjectAccess(projectId, user, { requireWrite: true });

  if (user.role !== ROLES.ADMIN && String(project.owner._id || project.owner) !== String(user._id)) {
    throw ApiError.forbidden('Only the project owner or an Admin can delete this project');
  }

  const projectName = project.name;
  await Promise.all([
    Deployment.deleteMany({ project: project._id }),
    Incident.deleteMany({ project: project._id }),
    EnvironmentConfig.deleteMany({ project: project._id }),
    RollbackSimulation.deleteMany({ project: project._id }),
    Project.deleteOne({ _id: project._id }),
  ]);

  await logAudit({
    actor: user,
    action: 'PROJECT_DELETED',
    entityType: 'Project',
    entityId: project._id,
    summary: `Deleted project "${projectName}" and associated records`,
    metadata: { name: projectName },
    ipAddress,
  });

  return { deletedId: String(project._id) };
}

export async function addProjectMember({ projectId, email, userId, user, ipAddress }) {
  const project = await assertProjectAccess(projectId, user, { requireWrite: true });

  if (user.role !== ROLES.ADMIN && String(project.owner._id || project.owner) !== String(user._id)) {
    throw ApiError.forbidden('Only the project owner or an Admin can manage team members');
  }

  const memberUser = userId
    ? await User.findById(userId)
    : await User.findOne({ email: email.toLowerCase() });

  if (!memberUser) {
    throw ApiError.notFound('User not found');
  }

  if (String(project.owner._id || project.owner) === String(memberUser._id)) {
    throw ApiError.conflict('User is already the project owner');
  }

  const exists = project.members.some((m) => String(m.user._id || m.user) === String(memberUser._id));
  if (exists) {
    throw ApiError.conflict('User is already a member of this project');
  }

  project.members.push({ user: memberUser._id, addedAt: new Date() });
  await project.save();

  await logAudit({
    actor: user,
    action: 'PROJECT_MEMBER_ADDED',
    entityType: 'Project',
    entityId: project._id,
    project: project._id,
    summary: `Added ${memberUser.email} to project "${project.name}"`,
    metadata: { memberEmail: memberUser.email, memberRole: memberUser.role },
    ipAddress,
  });

  return Project.findById(project._id)
    .populate('owner', 'name email role jobTitle')
    .populate('members.user', 'name email role jobTitle');
}

export async function removeProjectMember({ projectId, memberUserId, user, ipAddress }) {
  const project = await assertProjectAccess(projectId, user, { requireWrite: true });

  if (user.role !== ROLES.ADMIN && String(project.owner._id || project.owner) !== String(user._id)) {
    throw ApiError.forbidden('Only the project owner or an Admin can manage team members');
  }

  const beforeCount = project.members.length;
  project.members = project.members.filter(
    (m) => String(m.user._id || m.user) !== String(memberUserId)
  );
  if (project.members.length === beforeCount) {
    throw ApiError.notFound('Member not found on this project');
  }
  await project.save();

  await logAudit({
    actor: user,
    action: 'PROJECT_MEMBER_REMOVED',
    entityType: 'Project',
    entityId: project._id,
    project: project._id,
    summary: `Removed member from project "${project.name}"`,
    metadata: { memberUserId },
    ipAddress,
  });

  return Project.findById(project._id)
    .populate('owner', 'name email role jobTitle')
    .populate('members.user', 'name email role jobTitle');
}
