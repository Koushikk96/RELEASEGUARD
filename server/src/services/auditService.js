import { AuditLog } from '../models/AuditLog.js';
import { sanitizeForLog } from '../utils/constants.js';
import { buildPaginationMeta } from '../utils/ApiResponse.js';
import { logger } from '../utils/logger.js';

export async function logAudit({
  actor = null,
  action,
  entityType,
  entityId = '',
  project = null,
  summary,
  metadata = {},
  ipAddress = '',
}) {
  try {
    await AuditLog.create({
      actor: actor?._id || actor?.id || null,
      actorName: actor?.name || (actor?.email ? actor.email.split('@')[0] : 'System'),
      actorEmail: actor?.email || '',
      actorRole: actor?.role || '',
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      project: project || null,
      summary,
      metadata: sanitizeForLog(metadata || {}),
      ipAddress: ipAddress ? String(ipAddress).slice(0, 64) : '',
    });
  } catch (err) {
    // Audit write errors should be logged without exposing secrets or crashing completed actions.
    logger.error('Failed to persist audit log entry', { action, entityType, error: err.message });
  }
}

export function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '';
}

export async function queryAuditLogs({ user, accessibleProjectIds, query }) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
  const skip = (page - 1) * limit;

  const filter = {};
  if (user.role !== 'Admin') {
    filter.$or = [
      { actor: user._id },
      { project: { $in: accessibleProjectIds } },
    ];
  }

  if (query.action) filter.action = query.action;
  if (query.entityType) filter.entityType = query.entityType;
  if (query.actorId && /^[a-fA-F0-9]{24}$/.test(String(query.actorId))) {
    filter.actor = query.actorId;
  }
  if (query.projectId) {
    if (user.role !== 'Admin') {
      const allowed = accessibleProjectIds.some((id) => String(id) === String(query.projectId));
      if (!allowed) {
        return { items: [], meta: buildPaginationMeta({ page, limit, total: 0 }) };
      }
    }
    filter.project = query.projectId;
  }

  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const searchCond = [{ summary: regex }, { actorName: regex }, { actorEmail: regex }, { entityId: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
      delete filter.$or;
    } else {
      filter.$or = searchCond;
    }
  }

  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(query.from);
    if (query.to) filter.createdAt.$lte = new Date(query.to);
  }

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('project', 'name')
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
}
