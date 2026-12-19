import { z } from 'zod';
import { PROJECT_STATUSES } from '../utils/constants.js';
import { objectIdSchema } from './commonValidators.js';

const optionalUrlSchema = z
  .string()
  .trim()
  .max(300)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return ['http:', 'https:'].includes(parsed.protocol);
      } catch {
        return false;
      }
    },
    { message: 'Repository URL must be a valid http(s) URL' }
  );

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(100),
  description: z.string().trim().max(1000).optional().default(''),
  repositoryUrl: optionalUrlSchema.optional().default(''),
  techStack: z
    .union([
      z.array(z.string().trim().min(1).max(40)).max(20),
      z.string().transform((s) =>
        s
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, 20)
      ),
    ])
    .optional()
    .default([]),
  status: z.enum(PROJECT_STATUSES).optional().default('Active'),
});

export const updateProjectSchema = createProjectSchema.partial();

export const addProjectMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email().optional(),
  userId: objectIdSchema.optional(),
}).refine((data) => Boolean(data.email || data.userId), {
  message: 'Provide either email or userId',
});
