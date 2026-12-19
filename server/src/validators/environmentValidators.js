import { z } from 'zod';
import { ENVIRONMENTS } from '../utils/constants.js';
import { objectIdSchema } from './commonValidators.js';

export const envKeySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9_]{0,63}$/, 'Key must start with a letter and use A-Z, 0-9, or underscores only');

export const upsertEnvConfigSchema = z.object({
  projectId: objectIdSchema,
  environment: z.enum(ENVIRONMENTS),
  key: envKeySchema,
  value: z.string().max(500, 'Value must be 500 characters or fewer'),
  isSecret: z.boolean().optional().default(false),
  required: z.boolean().optional().default(true),
  description: z.string().trim().max(300).optional().default(''),
});

export const compareEnvQuerySchema = z.object({
  projectId: objectIdSchema,
});
