import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/constants.js';
import { logAudit } from './auditService.js';

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      tv: user.tokenVersion || 0,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

export function setAuthCookie(res, token) {
  res.cookie(env.COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
  });
}

export async function registerUser({ name, email, password, jobTitle, role, ipAddress }) {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw ApiError.conflict('An account with this email address already exists', null, 'EMAIL_EXISTS');
  }

  // First user registered in an empty instance receives Admin so a fresh setup can manage users.
  // Subsequent self-registrations can only choose Developer (default) or Viewer — never Admin.
  const userCount = await User.countDocuments();
  const assignedRole =
    userCount === 0
      ? ROLES.ADMIN
      : role === ROLES.VIEWER
        ? ROLES.VIEWER
        : ROLES.DEVELOPER;

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  const user = await User.create({
    name,
    email: normalizedEmail,
    passwordHash,
    role: assignedRole,
    jobTitle: jobTitle || (assignedRole === ROLES.ADMIN ? 'Platform Administrator' : 'Software Engineer'),
    lastLoginAt: new Date(),
  });

  const token = signAuthToken(user);

  await logAudit({
    actor: user,
    action: 'USER_REGISTERED',
    entityType: 'User',
    entityId: user._id,
    summary: `Registered account ${user.email} (${user.role})`,
    metadata: { role: user.role },
    ipAddress,
  });

  return { user: user.toJSON(), token };
}

export async function loginUser({ email, password, ipAddress }) {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash +tokenVersion');

  if (!user) {
    await logAudit({
      action: 'USER_LOGIN_FAILED',
      entityType: 'Auth',
      summary: `Failed login attempt for ${normalizedEmail}`,
      metadata: { reason: 'account_not_found' },
      ipAddress,
    });
    throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw ApiError.unauthorized('This account has been deactivated. Contact an administrator.', 'USER_INACTIVE');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    await logAudit({
      actor: user,
      action: 'USER_LOGIN_FAILED',
      entityType: 'Auth',
      entityId: user._id,
      summary: `Failed login attempt for ${user.email}`,
      metadata: { reason: 'invalid_password' },
      ipAddress,
    });
    throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAuthToken(user);

  await logAudit({
    actor: user,
    action: 'USER_LOGIN',
    entityType: 'Auth',
    entityId: user._id,
    summary: `${user.email} signed in`,
    ipAddress,
  });

  return { user: user.toJSON(), token };
}

export async function updateProfile({ user, data, ipAddress }) {
  const changes = {};
  if (data.name !== undefined) {
    user.name = data.name;
    changes.name = data.name;
  }
  if (data.jobTitle !== undefined) {
    user.jobTitle = data.jobTitle;
    changes.jobTitle = data.jobTitle;
  }
  await user.save();

  await logAudit({
    actor: user,
    action: 'PROFILE_UPDATED',
    entityType: 'User',
    entityId: user._id,
    summary: `Updated profile details for ${user.email}`,
    metadata: { changes },
    ipAddress,
  });

  return user.toJSON();
}

export async function changePassword({ userId, currentPassword, newPassword, ipAddress }) {
  const user = await User.findById(userId).select('+passwordHash +tokenVersion');
  if (!user) throw ApiError.notFound('User not found');

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw ApiError.badRequest('Current password is incorrect', null, 'INVALID_CURRENT_PASSWORD');
  }

  user.passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_ROUNDS);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  const token = signAuthToken(user);

  await logAudit({
    actor: user,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: user._id,
    summary: `Changed password for ${user.email}`,
    ipAddress,
  });

  return { user: user.toJSON(), token };
}

export async function listUsers() {
  return User.find().sort({ createdAt: -1 }).lean();
}

export async function listAssignableUsers() {
  return User.find({ isActive: true }, { name: 1, email: 1, role: 1, jobTitle: 1 })
    .sort({ name: 1 })
    .lean();
}

export async function updateUserRole({ targetUserId, role, actor, ipAddress }) {
  const target = await User.findById(targetUserId).select('+tokenVersion');
  if (!target) throw ApiError.notFound('User not found');

  if (target.role === ROLES.ADMIN && role !== ROLES.ADMIN && target.isActive) {
    const activeAdminCount = await User.countDocuments({ role: ROLES.ADMIN, isActive: true });
    if (activeAdminCount <= 1) {
      throw ApiError.conflict(
        'Cannot demote the last active Admin account. Promote another Admin first.',
        null,
        'LAST_ADMIN_PROTECTED'
      );
    }
  }

  const previousRole = target.role;
  target.role = role;
  target.tokenVersion = (target.tokenVersion || 0) + 1;
  await target.save();

  await logAudit({
    actor,
    action: 'USER_ROLE_UPDATED',
    entityType: 'User',
    entityId: target._id,
    summary: `Changed role for ${target.email} from ${previousRole} to ${role}`,
    metadata: { previousRole, newRole: role },
    ipAddress,
  });

  return target.toJSON();
}

export async function updateUserStatus({ targetUserId, isActive, actor, ipAddress }) {
  if (String(targetUserId) === String(actor._id) && !isActive) {
    throw ApiError.badRequest('You cannot deactivate your own account');
  }
  const target = await User.findById(targetUserId).select('+tokenVersion');
  if (!target) throw ApiError.notFound('User not found');

  if (target.role === ROLES.ADMIN && !isActive && target.isActive) {
    const activeAdminCount = await User.countDocuments({ role: ROLES.ADMIN, isActive: true });
    if (activeAdminCount <= 1) {
      throw ApiError.conflict(
        'Cannot deactivate the last active Admin account.',
        null,
        'LAST_ADMIN_PROTECTED'
      );
    }
  }

  target.isActive = isActive;
  if (!isActive) {
    target.tokenVersion = (target.tokenVersion || 0) + 1;
  }
  await target.save();

  await logAudit({
    actor,
    action: 'USER_STATUS_UPDATED',
    entityType: 'User',
    entityId: target._id,
    summary: `${isActive ? 'Activated' : 'Deactivated'} user ${target.email}`,
    metadata: { isActive },
    ipAddress,
  });

  return target.toJSON();
}
