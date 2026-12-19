import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { Deployment } from '../models/Deployment.js';
import { ApiError } from '../utils/ApiError.js';
import { assertProjectAccess, getAccessibleProjectIds } from '../services/projectService.js';
import {
  assessDeploymentRisk,
  evaluateDeploymentRisk,
  evaluateDeploymentsBatch,
} from '../services/riskEngine.js';

export const getRiskPortfolio = asyncHandler(async (req, res) => {
  const accessibleIds = await getAccessibleProjectIds(req.user);
  const filter = { project: { $in: accessibleIds } };

  if (req.query.projectId) {
    const allowed = accessibleIds.some((id) => String(id) === String(req.query.projectId));
    if (!allowed) {
      return sendSuccess(res, 200, 'Risk portfolio retrieved', {
        summary: { averageScore: 0, totalEvaluated: 0, readyCount: 0, cautionCount: 0, blockedCount: 0 },
        distribution: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((level) => ({ level, count: 0 })),
        deployments: [],
      });
    }
    filter.project = req.query.projectId;
  }

  const deployments = await Deployment.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('project', 'name status')
    .populate('triggeredBy', 'name email role')
    .lean();

  const evaluated = await evaluateDeploymentsBatch(deployments);
  evaluated.sort((a, b) => (b.risk?.score ?? 0) - (a.risk?.score ?? 0));

  const counts = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
  let readyCount = 0;
  let cautionCount = 0;
  let blockedCount = 0;
  for (const d of evaluated) {
    counts[d.risk.classification] = (counts[d.risk.classification] || 0) + 1;
    if (d.risk.readiness === 'READY') readyCount += 1;
    else if (d.risk.readiness === 'CAUTION') cautionCount += 1;
    else blockedCount += 1;
  }

  const averageScore = evaluated.length
    ? Math.round(evaluated.reduce((sum, d) => sum + d.risk.score, 0) / evaluated.length)
    : 0;

  return sendSuccess(res, 200, 'Risk portfolio retrieved', {
    summary: {
      averageScore,
      totalEvaluated: evaluated.length,
      readyCount,
      cautionCount,
      blockedCount,
    },
    distribution: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((level) => ({
      level,
      count: counts[level],
    })),
    deployments: evaluated,
  });
});

export const getDeploymentRisk = asyncHandler(async (req, res) => {
  const deployment = await Deployment.findById(req.params.id)
    .populate('project', 'name status')
    .populate('triggeredBy', 'name email role');
  if (!deployment) {
    throw ApiError.notFound('Deployment not found');
  }
  await assertProjectAccess(deployment.project._id, req.user);
  const risk = await assessDeploymentRisk(deployment, { persistSnapshot: true });

  return sendSuccess(res, 200, 'Deployment risk assessed', {
    deployment: {
      _id: deployment._id,
      version: deployment.version,
      branch: deployment.branch,
      commitHash: deployment.commitHash,
      environment: deployment.environment,
      status: deployment.status,
      project: deployment.project,
      hasRollbackPlan: deployment.hasRollbackPlan,
      testResults: deployment.testResults,
    },
    risk,
  });
});

export const postEvaluateRiskPreview = asyncHandler(async (req, res) => {
  const risk = evaluateDeploymentRisk(req.body);
  return sendSuccess(res, 200, 'Risk score calculated', { risk });
});
