import { Router } from 'express';
import { z } from 'zod';
import {
  getRiskPortfolio,
  getDeploymentRisk,
  postEvaluateRiskPreview,
} from '../controllers/riskController.js';
import { authenticate } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import { ENVIRONMENTS } from '../utils/constants.js';

const riskPreviewSchema = z.object({
  environment: z.enum(ENVIRONMENTS).default('Production'),
  testResults: z
    .object({
      passed: z.coerce.number().int().min(0).default(0),
      failed: z.coerce.number().int().min(0).default(0),
      skipped: z.coerce.number().int().min(0).default(0),
    })
    .default({ passed: 0, failed: 0, skipped: 0 }),
  hasRollbackPlan: z.boolean().default(false),
  missingRequiredEnvKeys: z.array(z.string().trim()).default([]),
  driftingEnvKeys: z.array(z.string().trim()).default([]),
  nonTargetSkewKeys: z.array(z.string().trim()).default([]),
  unresolvedCriticalIncidents: z.coerce.number().int().min(0).default(0),
});

const router = Router();

router.use(authenticate);
router.get('/portfolio', getRiskPortfolio);
router.get('/deployments/:id', validateObjectId('id'), getDeploymentRisk);
router.post('/evaluate', validate(riskPreviewSchema), postEvaluateRiskPreview);

export default router;
