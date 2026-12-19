import { z } from 'zod';
import { DEPLOYMENT_STATUSES, ENVIRONMENTS } from '../utils/constants.js';
import { objectIdSchema } from './commonValidators.js';

const testResultsSchema = z
  .object({
    passed: z.coerce.number().int().min(0).default(0),
    failed: z.coerce.number().int().min(0).default(0),
    skipped: z.coerce.number().int().min(0).default(0),
    total: z.coerce.number().int().min(0).optional(),
    durationMs: z.coerce.number().int().min(0).optional().default(0),
    summary: z.string().trim().max(500).optional().default(''),
  })
  .transform((tr) => ({
    ...tr,
    total: tr.total !== undefined && tr.total >= tr.passed + tr.failed + tr.skipped
      ? tr.total
      : tr.passed + tr.failed + tr.skipped,
  }));

export const createDeploymentSchema = z.object({
  projectId: objectIdSchema,
  version: z
    .string()
    .trim()
    .min(1, 'Version is required')
    .max(60)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._+-]*$/, 'Invalid version format (e.g., v1.2.0 or 2026.12.1)'),
  branch: z.string().trim().min(1, 'Branch is required').max(120).default('main'),
  commitHash: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-f0-9]{7,40}$/, 'Commit hash must be 7 to 40 hexadecimal characters'),
  environment: z.enum(ENVIRONMENTS),
  hasRollbackPlan: z.boolean().optional().default(false),
  rollbackPlanNotes: z.string().trim().max(1000).optional().default(''),
  releaseNotes: z.string().trim().max(2000).optional().default(''),
  testResults: testResultsSchema.optional().default({
    passed: 0,
    failed: 0,
    skipped: 0,
    total: 0,
    durationMs: 0,
    summary: '',
  }),
  initialLog: z.string().trim().max(1000).optional(),
});

export const transitionDeploymentSchema = z.object({
  targetStatus: z.enum(DEPLOYMENT_STATUSES),
  note: z.string().trim().max(500).optional().default(''),
  testResults: testResultsSchema.optional(),
  hasRollbackPlan: z.boolean().optional(),
  rollbackPlanNotes: z.string().trim().max(1000).optional(),
  logMessage: z.string().trim().max(1000).optional(),
});

export const updateDeploymentMetadataSchema = z.object({
  hasRollbackPlan: z.boolean().optional(),
  rollbackPlanNotes: z.string().trim().max(1000).optional(),
  releaseNotes: z.string().trim().max(2000).optional(),
  testResults: testResultsSchema.optional(),
});

export const appendDeploymentLogSchema = z.object({
  level: z.enum(['info', 'warn', 'error']).optional().default('info'),
  stage: z.string().trim().max(40).optional().default('pipeline'),
  message: z.string().trim().min(1, 'Log message is required').max(2000),
});
