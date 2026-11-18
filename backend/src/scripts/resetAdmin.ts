/**
 * Recovery tool for a lost admin password: makes the ADMIN_EMAIL account an active admin with
 * the password from ADMIN_PASSWORD (creating the account if needed) and signs it out everywhere.
 * Usage: set the values in backend/.env, then `npm run reset-admin`.
 */
import { connectDb, disconnectDb } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { hashPassword } from '../modules/auth/auth.service.js';
import { logger } from '../utils/logger.js';

async function main() {
  const email = env.ADMIN_EMAIL;
  const password = env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) in backend/.env first.');

  await connectDb();
  const user = await User.findOneAndUpdate(
    { email },
    {
      $set: { passwordHash: await hashPassword(password), role: 'admin', active: true, permissions: null },
      $setOnInsert: { name: env.ADMIN_NAME, email },
      $inc: { tokenVersion: 1 },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  logger.info(`Admin ${user.email} is active; sign in with the password from ADMIN_PASSWORD.`);
}

main()
  .catch((err) => {
    logger.fatal({ err }, 'Reset failed');
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
