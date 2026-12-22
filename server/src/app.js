import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { getUploadsDir, getSessionSecret, CLIENT_DIST_DIR } from './config.js';
import { initDatabase } from './db/database.js';
import { attachUser, requireSetupComplete } from './middleware/auth.js';
import { createSetupRouter } from './routes/setup.js';
import { createConfigRouter } from './routes/config.js';
import { createAuthRouter } from './routes/auth.js';
import { createPensRouter } from './routes/pens.js';
import { createAdminRouter } from './routes/admin.js';
import { createAiRouter } from './routes/ai.js';

export function createApp({ db = initDatabase(), secret = getSessionSecret() } = {}) {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      // Allow fonts and flexible inline preview iframe srcdoc
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(attachUser(db, secret));

  // Static uploaded branding assets (logo / favicon)
  app.use(
    '/uploads',
    express.static(getUploadsDir(), {
      maxAge: '7d',
      dotfiles: 'ignore',
    })
  );

  // API routes
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/setup', createSetupRouter(db, secret));
  app.use('/api/config', createConfigRouter(db));

  const setupGate = requireSetupComplete(db);
  app.use('/api/auth', setupGate, createAuthRouter(db, secret));
  app.use('/api/pens', setupGate, createPensRouter(db));
  app.use('/api/admin', setupGate, createAdminRouter(db));
  app.use('/api/ai', setupGate, createAiRouter(db));

  // Serve built React app in production
  if (fs.existsSync(CLIENT_DIST_DIR)) {
    app.use(express.static(CLIENT_DIST_DIR));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
      res.sendFile(path.join(CLIENT_DIST_DIR, 'index.html'));
    });
  }

  // Fallback error handler
  app.use((err, _req, res, _next) => {
    console.error('[Self-Pen Error]', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Internal server error.' });
  });

  return { app, db };
}
