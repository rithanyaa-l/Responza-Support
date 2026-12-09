import 'dotenv/config';
import { z } from 'zod';

const secret = z.string().min(32, 'must be at least 32 characters');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  /** Optional path to the built frontend (frontend/dist) to serve it from the API in production. */
  FRONTEND_DIST: z.string().optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/responza'),

  JWT_ACCESS_SECRET: secret,
  JWT_REFRESH_SECRET: secret,
  JWT_FILE_SECRET: secret,
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),

  /** First admin, created on startup only when the database has no admin yet. */
  ADMIN_NAME: z.string().trim().min(1).max(120).default('Responza Admin'),
  ADMIN_EMAIL: z.string().trim().toLowerCase().email('must be a valid email').optional(),
  ADMIN_PASSWORD: z.string().min(8, 'must be at least 8 characters').max(128).optional(),

  // Upload size caps in MB. 0 (the default) means no limit.
  MAX_VIDEO_MB: z.coerce.number().min(0).default(0),
  MAX_DOCUMENT_MB: z.coerce.number().min(0).default(0),

  ANTHROPIC_API_KEY: z.string().optional().default(''),
  AI_MODEL: z.string().default('claude-opus-5-5'),
  AI_MAX_TEMPLATES: z.coerce.number().int().min(5).max(200).default(60),
});

// Empty values in .env (e.g. "ADMIN_PASSWORD=") mean "not set".
const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ''));

const parsed = schema
  .superRefine((e, ctx) => {
    if (e.NODE_ENV !== 'production') return;
    // Never run production with the placeholder or shared secrets from .env.example.
    const secrets = [e.JWT_ACCESS_SECRET, e.JWT_REFRESH_SECRET, e.JWT_FILE_SECRET];
    secrets.forEach((s, i) => {
      if (/change-me/i.test(s)) ctx.addIssue({ code: 'custom', path: [['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'JWT_FILE_SECRET'][i]!], message: 'still uses the example value; set a random secret' });
    });
    if (new Set(secrets).size < 3) ctx.addIssue({ code: 'custom', path: ['JWT_*_SECRET'], message: 'the three JWT secrets must be different' });
  })
  .safeParse(raw);
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
  // Fail fast: the process must not start with a broken configuration.
  console.error(`Invalid environment configuration (backend/.env):\n${issues}`);
  process.exit(1);
}
if (process.env.SEED_ADMIN_EMAIL || process.env.SEED_ADMIN_PASSWORD) {
  console.warn('backend/.env: SEED_ADMIN_* settings are no longer used. Rename them to ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD.');
}

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  corsOrigins: parsed.data.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean),
  aiEnabled: parsed.data.ANTHROPIC_API_KEY.trim().length > 0,
};

export type Env = typeof env;
