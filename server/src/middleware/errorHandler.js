import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || undefined;

  if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid identifier for field "${err.path}".`;
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Validation failed';
    details = Object.fromEntries(
      Object.entries(err.errors).map(([field, errorObj]) => [field, errorObj.message])
    );
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyValue || {})[0] || 'resource';
    message = `A record with that ${duplicateField} already exists.`;
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON in request body.';
  }

  if (statusCode >= 500 && env.nodeEnv !== 'test') {
    console.error('[SpendFlow Error]', err);
  }

  const payload = {
    success: false,
    message,
  };

  if (details) {
    payload.errors = details;
  }

  if (env.nodeEnv === 'development' && statusCode >= 500 && err.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}
