import { z } from 'zod';
import { objectIdSchema } from './commonValidators.js';

export const simulateRollbackSchema = z.object({
  projectId: objectIdSchema,
  deploymentId: objectIdSchema,
  reason: z.string().trim().min(3, 'Provide a brief reason for the simulation').max(1000),
  notes: z.string().trim().max(2000).optional().default(''),
});
