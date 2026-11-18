import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

interface Schemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

/**
 * Validates and replaces req.body / req.query / req.params with the parsed values.
 * Zod errors are turned into 400 responses by the error handler.
 */
export const validate =
  (s: Schemas): RequestHandler =>
  (req, _res, next) => {
    try {
      if (s.params) req.params = s.params.parse(req.params) as typeof req.params;
      if (s.query) Object.defineProperty(req, 'query', { value: s.query.parse(req.query), writable: true });
      if (s.body) req.body = s.body.parse(req.body);
      next();
    } catch (err) {
      next(err);
    }
  };
