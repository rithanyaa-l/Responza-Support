import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as c from './auth.controller.js';
import { changePasswordBody, loginBody, updateProfileBody } from './auth.schemas.js';

export const authRouter = Router();

authRouter.post('/login', authLimiter, validate({ body: loginBody }), asyncHandler(c.login));
authRouter.post('/refresh', asyncHandler(c.refresh));
authRouter.post('/logout', asyncHandler(c.logout));

authRouter.get('/me', requireAuth, asyncHandler(c.me));
authRouter.patch('/me', requireAuth, validate({ body: updateProfileBody }), asyncHandler(c.updateMe));
authRouter.get('/me/stats', requireAuth, asyncHandler(c.stats));
authRouter.post(
  '/me/password',
  requireAuth,
  authLimiter,
  validate({ body: changePasswordBody }),
  asyncHandler(c.changePassword),
);
