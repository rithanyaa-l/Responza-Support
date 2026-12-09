import { AiFeedback } from '../models/AiFeedback.js';
import { MediaFile } from '../models/MediaFile.js';
import { Template } from '../models/Template.js';
import { TemplateTrash } from '../models/TemplateTrash.js';
import { User } from '../models/User.js';
import { hashPassword } from '../modules/auth/auth.service.js';
import { logger } from '../utils/logger.js';
import { env } from './env.js';

/** Makes MongoDB's indexes match the schemas (creates new ones, drops ones no longer defined). */
export async function syncIndexes() {
  await Promise.all([User, Template, TemplateTrash, MediaFile, AiFeedback].map((m) => m.syncIndexes()));
  // Voice templates are no longer offered: keep any old ones as text templates.
  const r = await Template.collection.updateMany({ type: { $ne: 'text' } }, { $set: { type: 'text' } });
  if (r.modifiedCount) logger.info(`Converted ${r.modifiedCount} voice template(s) to text templates`);
}

/**
 * Creates the first admin from ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD when the database
 * has no active admin. Once an admin exists these settings are not used again: changing them
 * later does not change any account (use Manage access or `npm run reset-admin`).
 */
export async function ensureAdmin() {
  if (await User.exists({ role: 'admin', active: true })) return;

  const email = env.ADMIN_EMAIL;
  const password = env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error(
      'No admin account exists yet. Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env, then start the server again.',
    );
  }

  const existing = await User.findOne({ email });
  if (existing) {
    // The email already belongs to someone (for example an agent): promote that account.
    existing.role = 'admin';
    existing.active = true;
    existing.permissions = null as unknown as string[];
    existing.tokenVersion += 1;
    await existing.save();
    logger.warn(`No active admin was found, so ${email} (already registered) was made admin. Its password was not changed.`);
    return;
  }

  await User.create({ name: env.ADMIN_NAME, email, passwordHash: await hashPassword(password), role: 'admin' });
  logger.info(`Created admin ${email}. Sign in and change the password from My profile.`);
}
