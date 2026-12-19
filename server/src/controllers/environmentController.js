import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { objectIdSchema } from '../validators/commonValidators.js';
import { assertProjectAccess } from '../services/projectService.js';
import {
  listEnvironmentConfigs,
  upsertEnvironmentConfig,
  deleteEnvironmentConfig,
  compareEnvironments,
} from '../services/environmentService.js';
import { getClientIp } from '../services/auditService.js';

function assertProjectIdQuery(projectId) {
  const parsed = objectIdSchema.safeParse(projectId);
  if (!parsed.success) {
    throw ApiError.badRequest('Valid projectId query parameter is required', null, 'INVALID_ID');
  }
  return parsed.data;
}

export const getEnvironments = asyncHandler(async (req, res) => {
  const projectId = assertProjectIdQuery(req.query.projectId);
  await assertProjectAccess(projectId, req.user);
  const configs = await listEnvironmentConfigs(projectId, req.query.environment || null);
  return sendSuccess(res, 200, 'Environment configurations retrieved', { configs });
});

export const getCompareEnvironments = asyncHandler(async (req, res) => {
  const projectId = assertProjectIdQuery(req.query.projectId);
  const project = await assertProjectAccess(projectId, req.user);
  const comparison = await compareEnvironments(projectId);
  return sendSuccess(res, 200, 'Environment comparison complete', {
    project: { _id: project._id, name: project.name },
    comparison,
  });
});

export const putEnvironmentConfig = asyncHandler(async (req, res) => {
  const project = await assertProjectAccess(req.body.projectId, req.user, { requireWrite: true });
  const config = await upsertEnvironmentConfig({
    project,
    data: req.body,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  const comparison = await compareEnvironments(project._id);
  return sendSuccess(res, 200, 'Environment configuration saved', { config, comparison });
});

export const removeEnvironmentConfig = asyncHandler(async (req, res) => {
  const project = await assertProjectAccess(req.params.projectId, req.user, { requireWrite: true });
  const result = await deleteEnvironmentConfig({
    configId: req.params.configId,
    project,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  const comparison = await compareEnvironments(project._id);
  return sendSuccess(res, 200, 'Environment configuration deleted', { ...result, comparison });
});
