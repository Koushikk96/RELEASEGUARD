import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(ApiError.badRequest('Validation failed', details, 'VALIDATION_ERROR'));
    }
    req[source] = result.data;
    next();
  };
}

export function validateObjectId(...paramNames) {
  return (req, _res, next) => {
    for (const name of paramNames) {
      const value = req.params[name];
      if (!value || !mongoose.Types.ObjectId.isValid(value)) {
        return next(ApiError.badRequest(`Invalid identifier for parameter '${name}'`, null, 'INVALID_ID'));
      }
    }
    next();
  };
}
