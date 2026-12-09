import { createApp } from './app.js';
import { ensureAdmin, syncIndexes } from './config/bootstrap.js';
import { connectDb, disconnectDb } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

async function main() {
  await connectDb();
  await syncIndexes();
  await ensureAdmin();
  const server = createApp().listen(env.PORT, () => {
    logger.info(`Responza API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    if (!env.aiEnabled) logger.info('AI suggestions are off (ANTHROPIC_API_KEY is not set)');
  });
  // Uploads of large training videos can take a long time: never cut a request off.
  server.requestTimeout = 0;

  const shutdown = (signal: string) => {
    logger.info(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDb().catch(() => undefined);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (err) => logger.error({ err }, 'Unhandled promise rejection'));
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start');
  process.exit(1);
});
