import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  registerUser,
  loginUser,
  setAuthCookie,
  clearAuthCookie,
  updateProfile,
  changePassword,
} from '../services/authService.js';
import { logAudit, getClientIp } from '../services/auditService.js';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { extractToken } from '../middleware/auth.js';

export const register = asyncHandler(async (req, res) => {
  const { user, token } = await registerUser({
    ...req.body,
    ipAddress: getClientIp(req),
  });
  setAuthCookie(res, token);
  return sendSuccess(res, 201, 'Account created successfully', { user, token });
});

export const login = asyncHandler(async (req, res) => {
  const { user, token } = await loginUser({
    ...req.body,
    ipAddress: getClientIp(req),
  });
  setAuthCookie(res, token);
  return sendSuccess(res, 200, 'Signed in successfully', { user, token });
});

export const logout = asyncHandler(async (req, res) => {
  const token = extractToken(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET);
      if (decoded?.sub) {
        const actor = await User.findById(decoded.sub);
        if (actor) {
          await logAudit({
            actor,
            action: 'USER_LOGOUT',
            entityType: 'Auth',
            entityId: actor._id,
            summary: `${actor.email} signed out`,
            ipAddress: getClientIp(req),
          });
        }
      }
    } catch {
      // Ignore expired/invalid tokens during logout.
    }
  }
  clearAuthCookie(res);
  return sendSuccess(res, 200, 'Signed out successfully');
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, 200, 'Current user retrieved', { user: req.user.toJSON() });
});

export const patchMe = asyncHandler(async (req, res) => {
  const user = await updateProfile({
    user: req.user,
    data: req.body,
    ipAddress: getClientIp(req),
  });
  return sendSuccess(res, 200, 'Profile updated successfully', { user });
});

export const postChangePassword = asyncHandler(async (req, res) => {
  const { user, token } = await changePassword({
    userId: req.user._id,
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
    ipAddress: getClientIp(req),
  });
  setAuthCookie(res, token);
  return sendSuccess(res, 200, 'Password updated successfully', { user, token });
});
