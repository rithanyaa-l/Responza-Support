import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const common = { standardHeaders: 'draft-7' as const, legacyHeaders: false, skip: () => env.isTest };

export const authLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { error: { code: 'RATE_LIMIT', message: 'Too many sign-in attempts. Please wait a few minutes.' } },
});

export const aiLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 20,
  message: { error: { code: 'RATE_LIMIT', message: 'Rate limit reached. Please try again in a minute.' } },
});

export const apiLimiter = rateLimit({ ...common, windowMs: 60 * 1000, limit: 600 });
