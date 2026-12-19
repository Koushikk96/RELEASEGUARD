import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  listUsers,
  listAssignableUsers,
  updateUserRole,
  updateUserStatus,
} from '../services/authService.js';
import { getClientIp } from '../services/auditService.js';

export const getUsers = asyncHandler(async (_req, res) => {
  const users = await listUsers();
  return sendSuccess(res, 200, 'Users retrieved', { users });
});

export const getAssignableUsers = asyncHandler(async (req, res) => {
  const users = await listAssignableUsers();
  const safe =
    req.user.role === 'Admin'
      ? users
      : users.map((u) => ({ _id: u._id, name: u.name, role: u.role, jobTitle: u.jobTitle }));
  return sendSuccess(res, 200, 'Assignable users retrieved', { users: safe });
});

export const patchUserRole = asyncHandler(async (req, res) => {
  const user = await updateUserRole({
    targetUserId: req.params.id,
    role: req.body.role,
    actor: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 200, 'User role updated', { user });
});

export const patchUserStatus = asyncHandler(async (req, res) => {
  const user = await updateUserStatus({
    targetUserId: req.params.id,
    isActive: req.body.isActive,
    actor: req.user,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 200, 'User status updated', { user });
});
