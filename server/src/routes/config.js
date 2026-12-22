import express from 'express';
import { hasAdminUser } from '../db/database.js';
import { getPublicSettings } from '../services/settings.js';
import { THEME_PRESETS } from '../services/themes.js';

export function createConfigRouter(db) {
  const router = express.Router();

  router.get('/', (req, res) => {
    res.json({
      setup_required: !hasAdminUser(db),
      config: getPublicSettings(db),
      themes: THEME_PRESETS,
      user: req.user || null,
    });
  });

  return router;
}
