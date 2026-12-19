import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { objectIdSchema } from '../validators/commonValidators.js';
import {
  previewRollback,
  simulateRollback,
  listRollbackSimulations,
} from '../services/rollbackService.js';
import { getClientIp } from '../services/auditService.js';

export const getRollbackPreview = asyncHandler(async (req, res) => {
  const pParsed = objectIdSchema.safeParse(req.query.projectId);
  const dParsed = objectIdSchema.safeParse(req.query.deploymentId);
  if (!pParsed.success || !dParsed.success) {
    throw ApiError.badRequest('Valid projectId and deploymentId query parameters are required');
  }
  const preview = await previewRollback({
    projectId: pParsed.data,
    deploymentId: dParsed.data,
    user: req.user,
  });
  return sendSuccess(res, 200, 'Rollback simulation preview generated', { preview });
});

export const postSimulateRollback = asyncHandler(async (req, res) => {
  const simulation = await simulateRollback({
    ...req.body,
    user: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(
    res,
    201,
    'Rollback simulation recorded (no production infrastructure modified)',
    { simulation }
  );
});

export const getRollbackHistory = asyncHandler(async (req, res) => {
  const { items, meta } = await listRollbackSimulations({ user: req.user, query: req.query });
  return sendSuccess(res, 200, 'Rollback simulation history retrieved', { simulations: items }, meta);
});
