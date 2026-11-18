import path from 'node:path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { matchRouter } from './modules/match/match.routes.js';
import { mediaRouter } from './modules/media/media.routes.js';
import { templatesRouter } from './modules/templates/templates.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { logger } from './utils/logger.js';

const noCacheHtml = (res: express.Response, file: string) => {
  if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
};

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'same-site' },
      // Applies when the API also serves the built UI. Screenshot OCR (Tesseract) loads its worker,
      // WASM core and language data from public CDNs; everything else is same-origin.
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'wasm-unsafe-eval'", 'blob:', 'https://cdn.jsdelivr.net'],
          workerSrc: ["'self'", 'blob:'],
          connectSrc: ["'self'", 'https://cdn.jsdelivr.net', 'https://tessdata.projectnaptha.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          mediaSrc: ["'self'", 'blob:'],
          frameAncestors: ["'none'"],
        },
      },
    }),
  );
  app.use(cors({ origin: env.corsOrigins, credentials: true }));
  app.use(compression({ filter: (req, res) => !req.path.endsWith('/file') && compression.filter(req, res) }));
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url === '/api/health' },
      // One short line per request; full headers are noise (and may carry tokens).
      serializers: {
        req: (req: { method: string; url: string }) => ({ method: req.method, url: req.url.split('?')[0] }),
        res: (res: { statusCode: number }) => ({ status: res.statusCode }),
      },
    }),
  );
  app.use(cookieParser());

  // Larger JSON limits only where they are needed; body-parser skips bodies that are already parsed.
  app.use('/api/match/ai', express.json({ limit: '10mb' }));
  app.use('/api/templates/import', express.json({ limit: '8mb' }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const dbUp = mongoose.connection.readyState === 1;
    res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'degraded', db: dbUp ? 'up' : 'down' });
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/templates', templatesRouter);
  app.use('/api/match', matchRouter);
  app.use('/api/media', mediaRouter);

  // Production: optionally serve the built frontend from the same origin (keeps the refresh cookie first-party).
  if (env.FRONTEND_DIST) {
    const dist = path.resolve(env.FRONTEND_DIST);
    app.use(express.static(dist, { index: false, maxAge: '7d', setHeaders: noCacheHtml }));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
