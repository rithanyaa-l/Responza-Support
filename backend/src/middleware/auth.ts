import type { Request, RequestHandler } from 'express';
import { PERMISSION_CATALOG, effectivePermissions, type Permission } from '../config/permissions.js';
import { User, type Role } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/tokens.js';

const PERMISSION_LABEL = Object.fromEntries(PERMISSION_CATALOG.map((p) => [p.key, p.label.toLowerCase()])) as Record<Permission, string>;

export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return next(ApiError.unauthorized());
  try {
    const p = verifyAccessToken(token);
    req.user = { id: p.sub, name: p.name, role: p.role };
    next();
  } catch {
    next(new ApiError(401, 'Your session has expired. Please sign in again.', 'TOKEN_EXPIRED'));
  }
};

/**
 * Loads the user's current permissions from the database (so an admin's change applies on the
 * next request, not after the access token expires) and requires `perm` if given.
 * Disabled accounts are rejected here too.
 */
export const requirePermission =
  (perm?: Permission): RequestHandler =>
  async (req, _res, next) => {
    try {
      if (!req.user) return next(ApiError.unauthorized());
      const u = await User.findById(req.user.id, { role: 1, active: 1, permissions: 1 }).lean();
      if (!u || !u.active) return next(ApiError.unauthorized('Your account is disabled. Contact your admin.'));
      const perms = effectivePermissions(u.role as Role, Array.isArray(u.permissions) ? u.permissions : null);
      req.user.role = u.role as Role;
      req.user.permissions = perms;
      if (perm && !perms.includes(perm)) return next(ApiError.forbidden(`You don't have access to ${PERMISSION_LABEL[perm]}. Ask your admin.`));
      next();
    } catch (err) {
      next(err);
    }
  };

/** Small helper for checks inside handlers (after requirePermission has run). */
export const has = (req: Request, perm: Permission) => !!req.user?.permissions?.includes(perm);

/** Per-route check for routers that already ran requirePermission() once. */
export const need =
  (perm: Permission): RequestHandler =>
  (req, _res, next) =>
    has(req, perm) ? next() : next(ApiError.forbidden(`You don't have access to ${PERMISSION_LABEL[perm]}. Ask your admin.`));

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
    next();
  };
