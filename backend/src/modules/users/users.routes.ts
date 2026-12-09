import { Router } from 'express';
import { z } from 'zod';
import { ALL_PERMISSIONS, PERMISSION_CATALOG, ROLE_DEFAULTS, SUPPORT_BLOCKED, isPermission } from '../../config/permissions.js';
import { requireAuth, requirePermission, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ROLES, User, toPublicUser } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { idParams } from '../../utils/objectId.js';
import { password } from '../auth/auth.schemas.js';
import { hashPassword } from '../auth/auth.service.js';

const createBody = z.object({
  name: z.string().trim().min(1, 'Full name is required').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password,
  role: z.enum(ROLES).default('agent'),
  team: z.string().trim().max(120).default(''),
});

const updateBody = z
  .object({
    name: z.string().trim().min(1).max(120),
    role: z.enum(ROLES),
    active: z.boolean(),
    designation: z.string().trim().max(120),
    team: z.string().trim().max(120),
    /** Custom permissions for an agent or support user, or null to go back to the role defaults. */
    permissions: z
      .array(z.string().refine(isPermission, 'Unknown permission'))
      .max(ALL_PERMISSIONS.length)
      .nullable(),
  })
  .partial();

const resetBody = z.object({ password });

/** Admin-only user management. Accounts are never self-registered. */
export const usersRouter = Router();
// requirePermission() refreshes the role from the database, so a demoted admin loses access at once.
usersRouter.use(requireAuth, requirePermission(), requireRole('admin'));

/** What can be granted, with the defaults, for the Manage access screen. */
usersRouter.get('/access-catalog', (_req, res) => {
  res.json({ permissions: PERMISSION_CATALOG, defaults: ROLE_DEFAULTS, blocked: { support: SUPPORT_BLOCKED } });
});

usersRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const users = await User.find().sort({ name: 1 });
    res.json({ items: users.map(toPublicUser) });
  }),
);

usersRouter.post(
  '/',
  validate({ body: createBody }),
  asyncHandler(async (req, res) => {
    const { password: plain, ...rest } = req.body as z.infer<typeof createBody>;
    if (await User.exists({ email: rest.email })) throw ApiError.conflict('A user with this email already exists');
    const user = await User.create({ ...rest, passwordHash: await hashPassword(plain) });
    res.status(201).json({ user: toPublicUser(user) });
  }),
);

usersRouter.patch(
  '/:id',
  validate({ params: idParams, body: updateBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof updateBody>;
    const leavesAdmin = body.role !== undefined && body.role !== 'admin';
    if (req.params.id === req.user!.id && (leavesAdmin || body.active === false)) {
      throw ApiError.badRequest('You cannot remove your own admin access');
    }
    const user = await User.findById(req.params.id);
    if (!user) throw ApiError.notFound('User not found');
    const demotesAdmin = user.role === 'admin' && (leavesAdmin || body.active === false);
    if (demotesAdmin && (await User.countDocuments({ role: 'admin', active: true })) <= 1) {
      throw ApiError.badRequest('At least one active admin is required');
    }
    const nextRole = body.role ?? user.role;
    if (body.permissions !== undefined && nextRole === 'admin') {
      throw ApiError.badRequest('Admins always have every permission. Set Access to Agent or Support to customise permissions.');
    }
    if (nextRole === 'support' && body.permissions?.some((p) => (SUPPORT_BLOCKED as string[]).includes(p))) {
      throw ApiError.badRequest('Support users cannot download or delete. Untick those permissions.');
    }
    // Disabling or changing role signs the user out everywhere.
    const roleChanged = body.role !== undefined && body.role !== user.role;
    const signOut = body.active === false || roleChanged;
    Object.assign(user, body);
    // A new role starts from that role's defaults; admins have everything.
    if (nextRole === 'admin' || (roleChanged && body.permissions === undefined)) user.permissions = null as unknown as string[];
    if (signOut) user.tokenVersion += 1;
    await user.save();
    res.json({ user: toPublicUser(user) });
  }),
);

usersRouter.post(
  '/:id/reset-password',
  validate({ params: idParams, body: resetBody }),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw ApiError.notFound('User not found');
    user.passwordHash = await hashPassword((req.body as z.infer<typeof resetBody>).password);
    user.tokenVersion += 1;
    await user.save();
    res.status(204).end();
  }),
);
