import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { getDashboardSummary } from '../services/dashboardService.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const range = ['7d', '30d', '90d', 'all'].includes(req.query.range) ? req.query.range : '30d';
  const projectId = req.query.projectId || null;
  const summary = await getDashboardSummary({ user: req.user, range, projectId });
  return sendSuccess(res, 200, 'Dashboard analytics retrieved', summary);
});
