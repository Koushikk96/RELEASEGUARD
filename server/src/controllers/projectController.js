import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  listProjects,
  getProjectDetail,
  createProject,
  updateProject,
  deleteProject,
  addProjectMember,
  removeProjectMember,
} from '../services/projectService.js';
import { getClientIp } from '../services/auditService.js';

export const getProjects = asyncHandler(async (req, res) => {
  const { items, meta } = await listProjects({ user: req.user, query: req.query });
  return sendSuccess(res, 200, 'Projects retrieved', { projects: items }, meta);
});

export const getProject = asyncHandler(async (req, res) => {
  const project = await getProjectDetail({ projectId: req.params.id, user: req.user });
  return sendSuccess(res, 200, 'Project retrieved', { project });
});

export const postProject = asyncHandler(async (req, res) => {
  const project = await createProject({
    data: req.body,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 201, 'Project created successfully', { project });
});

export const patchProject = asyncHandler(async (req, res) => {
  const project = await updateProject({
    projectId: req.params.id,
    data: req.body,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 200, 'Project updated successfully', { project });
});

export const removeProject = asyncHandler(async (req, res) => {
  const result = await deleteProject({
    projectId: req.params.id,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 200, 'Project deleted successfully', result);
});

export const postProjectMember = asyncHandler(async (req, res) => {
  const project = await addProjectMember({
    projectId: req.params.id,
    email: req.body.email,
    userId: req.body.userId,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 200, 'Member added to project', { project });
});

export const deleteProjectMember = asyncHandler(async (req, res) => {
  const project = await removeProjectMember({
    projectId: req.params.id,
    memberUserId: req.params.userId,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 200, 'Member removed from project', { project });
});
