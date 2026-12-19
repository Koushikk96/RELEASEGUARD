import { z } from 'zod';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../utils/constants.js';
import { objectIdSchema } from './commonValidators.js';

export const createIncidentSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
  description: z.string().trim().max(3000).optional().default(''),
  severity: z.enum(INCIDENT_SEVERITIES).default('Medium'),
  status: z.enum(INCIDENT_STATUSES).optional().default('Open'),
  projectId: objectIdSchema,
  deploymentId: objectIdSchema.nullable().optional().default(null),
  assignedToId: objectIdSchema.nullable().optional().default(null),
  resolutionNotes: z.string().trim().max(2000).optional().default(''),
});

export const updateIncidentSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().max(3000).optional(),
  severity: z.enum(INCIDENT_SEVERITIES).optional(),
  status: z.enum(INCIDENT_STATUSES).optional(),
  deploymentId: objectIdSchema.nullable().optional(),
  assignedToId: objectIdSchema.nullable().optional(),
  resolutionNotes: z.string().trim().max(2000).optional(),
});
