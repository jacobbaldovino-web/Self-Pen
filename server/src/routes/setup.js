import express from 'express';
import bcrypt from 'bcryptjs';
import { hasAdminUser } from '../db/database.js';
import { saveSettings, getPublicSettings } from '../services/settings.js';
import { createSession, setSessionCookie } from '../middleware/auth.js';

export function createSetupRouter(db, secret) {
  const router = express.Router();

  router.get('/status', (_req, res) => {
    res.json({ setup_required: !hasAdminUser(db) });
  });

  router.post('/complete', (req, res) => {
    if (hasAdminUser(db)) {
      return res.status(409).json({ error: 'Setup has already been completed.' });
    }

    const username = String(req.body?.username || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!/^[a-zA-Z0-9_-]{3,32}$/.test(username)) {
      return res.status(400).json({
        error: 'Username must be 3–32 characters using letters, numbers, underscores, or hyphens.',
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);

    let user;
    const tx = db.transaction(() => {
      if (hasAdminUser(db)) {
        throw new Error('ALREADY_SETUP');
      }
      const info = db
        .prepare(
          "INSERT INTO users (username, email, password_hash, role, is_active) VALUES (?, ?, ?, 'admin', 1)"
        )
        .run(username, email, passwordHash);
      user = db
        .prepare('SELECT id, username, email, role, is_active, created_at FROM users WHERE id = ?')
        .get(info.lastInsertRowid);

      saveSettings(db, {
        site_name: req.body?.site_name,
        site_tagline: req.body?.site_tagline,
        theme_preset: req.body?.theme_preset,
        registration_mode: req.body?.registration_mode,
        allow_guests:
          typeof req.body?.allow_guests === 'boolean' ? req.body.allow_guests : undefined,
        allow_guest_explore:
          typeof req.body?.allow_guest_explore === 'boolean'
            ? req.body.allow_guest_explore
            : undefined,
      });
    });

    try {
      tx();
    } catch (err) {
      if (err.message === 'ALREADY_SETUP') {
        return res.status(409).json({ error: 'Setup has already been completed.' });
      }
      return res.status(500).json({ error: 'Failed to complete initial setup.' });
    }

    const { token } = createSession(db, user.id, secret);
    setSessionCookie(res, token);

    res.status(201).json({
      user: { ...user, is_active: Boolean(user.is_active) },
      config: getPublicSettings(db),
    });
  });

  return router;
}
