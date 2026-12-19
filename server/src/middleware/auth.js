import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function extractToken(req) {
  if (req.cookies && req.cookies[env.COOKIE_NAME]) {
    return req.cookies[env.COOKIE_NAME];
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw ApiError.unauthorized('Authentication token is missing', 'TOKEN_MISSING');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Authentication token has expired', 'TOKEN_EXPIRED');
    }
    throw ApiError.unauthorized('Invalid authentication token', 'TOKEN_INVALID');
  }

  if (!decoded || !decoded.sub) {
    throw ApiError.unauthorized('Invalid token payload', 'TOKEN_INVALID');
  }

  const user = await User.findById(decoded.sub).select('+tokenVersion');
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Account is unavailable or deactivated', 'USER_INACTIVE');
  }

  if (typeof decoded.tv === 'number' && decoded.tv !== user.tokenVersion) {
    throw ApiError.unauthorized('Session has been revoked. Please sign in again.', 'TOKEN_REVOKED');
  }

  req.user = user;
  next();
});

export function requireRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          `Role '${req.user.role}' is not authorized to perform this action`,
          'INSUFFICIENT_ROLE'
        )
      );
    }
    next();
  };
}
