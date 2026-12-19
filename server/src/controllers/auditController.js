import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { queryAuditLogs } from '../services/auditService.js';
import { getAccessibleProjectIds } from '../services/projectService.js';

export const getAuditLogs = asyncHandler(async (req, res) => {
  const accessibleProjectIds = await getAccessibleProjectIds(req.user);
  const { items, meta } = await queryAuditLogs({
    user: req.user,
    accessibleProjectIds,
    query: req.query,
  });
  return sendSuccess(res, 200, 'Audit logs retrieved', { logs: items }, meta);
});
