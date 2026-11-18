import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

export const notFound: RequestHandler = (req, _res, next) => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

const fieldLabel = (path: PropertyKey[]) => path.map(String).join('.') || 'request';

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let status = 500;
  let body: { error: { code: string; message: string; details?: unknown } } = {
    error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' },
  };

  if (err instanceof ApiError) {
    status = err.status;
    body = { error: { code: err.code, message: err.message, details: err.details } };
  } else if (err instanceof ZodError) {
    status = 400;
    const first = err.issues[0];
    body = {
      error: {
        code: 'VALIDATION',
        message: first ? `${fieldLabel(first.path)}: ${first.message}` : 'Invalid request',
        details: err.issues.map((i) => ({ path: fieldLabel(i.path), message: i.message })),
      },
    };
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    body = { error: { code: 'BAD_ID', message: 'Invalid id' } };
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    body = { error: { code: 'VALIDATION', message: Object.values(err.errors)[0]?.message ?? 'Invalid data' } };
  } else if ((err as { code?: number }).code === 11000) {
    status = 409;
    body = { error: { code: 'DUPLICATE', message: 'This record already exists' } };
  } else if ((err as { type?: string }).type === 'entity.too.large') {
    status = 413;
    body = { error: { code: 'TOO_LARGE', message: 'The request is too large' } };
  }

  if (status >= 500) logger.error({ err, url: req.originalUrl }, 'Unhandled error');
  res.status(status).json(body);
};
