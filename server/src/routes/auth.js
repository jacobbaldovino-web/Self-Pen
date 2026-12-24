import express from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { getAllSettings } from '../services/settings.js';
import { parseUserPreferences, sanitizeUserPreferences } from '../services/userPreferences.js';
import {
  createSession,
  deleteSession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
} from '../middleware/auth.js';
import { SESSION_COOKIE_NAME } from '../config.js';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait a bit and try again.' },
});

export function createAuthRouter(db, secret) {
  const router = express.Router();

  router.get('/me', (req, res) => {
    res.json({ user: req.user || null });
  });

  router.post('/login', authLimiter, (req, res) => {
    const identifier = String(req.body?.identifier || req.body?.username || req.body?.email || '').trim();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username/email and password are required.' });
    }

    const user = db
      .prepare(
        'SELECT id, username, email, password_hash, role, is_active, preferences, created_at FROM users WHERE username = ? OR email = ? LIMIT 1'
      )
      .get(identifier, identifier.toLowerCase());

    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }
    if (!user.is_active) {
      return res.status(403).json({ error: 'This account has been disabled by an administrator.' });
    }

    const { token } = createSession(db, user.id, secret);
    setSessionCookie(res, token);

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        is_active: Boolean(user.is_active),
        preferences: parseUserPreferences(user.preferences),
        created_at: user.created_at,
      },
    });
  });

  router.post('/register', authLimiter, (req, res) => {
    const settings = getAllSettings(db);
    if (settings.registration_mode === 'admin_only') {
      return res.status(403).json({ error: 'Registration is currently disabled. Ask an admin for an account.' });
    }

    const username = String(req.body?.username || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const inviteCode = String(req.body?.invite_code || '').trim();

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

    let inviteRow = null;
    if (settings.registration_mode === 'invite') {
      if (!inviteCode) {
        return res.status(400).json({ error: 'An invite code is required to sign up.' });
      }
      inviteRow = db.prepare('SELECT * FROM invites WHERE code = ?').get(inviteCode);
      if (
        !inviteRow ||
        !inviteRow.is_active ||
        inviteRow.uses_count >= inviteRow.max_uses ||
        (inviteRow.expires_at && new Date(inviteRow.expires_at).getTime() <= Date.now())
      ) {
        return res.status(400).json({ error: 'This invite code is invalid, expired, or fully used.' });
      }
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1')
      .get(username, email);
    if (existing) {
      return res.status(409).json({ error: 'A user with that username or email already exists.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);

    let createdUser;
    const tx = db.transaction(() => {
      if (inviteRow) {
        const updated = db
          .prepare(
            'UPDATE invites SET uses_count = uses_count + 1 WHERE id = ? AND uses_count < max_uses AND is_active = 1'
          )
          .run(inviteRow.id);
        if (updated.changes !== 1) {
          throw new Error('INVITE_EXHAUSTED');
        }
      }

      const info = db
        .prepare(
          "INSERT INTO users (username, email, password_hash, role, is_active) VALUES (?, ?, ?, 'user', 1)"
        )
        .run(username, email, passwordHash);
      createdUser = db
        .prepare('SELECT id, username, email, role, is_active, preferences, created_at FROM users WHERE id = ?')
        .get(info.lastInsertRowid);
    });

    try {
      tx();
    } catch (err) {
      if (err.message === 'INVITE_EXHAUSTED') {
        return res.status(400).json({ error: 'This invite code has already reached its usage limit.' });
      }
      return res.status(500).json({ error: 'Could not create account.' });
    }

    const { token } = createSession(db, createdUser.id, secret);
    setSessionCookie(res, token);

    res.status(201).json({
      user: {
        ...createdUser,
        is_active: Boolean(createdUser.is_active),
        preferences: parseUserPreferences(createdUser.preferences),
      },
    });
  });

  router.post('/logout', (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    deleteSession(db, token, secret);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.get('/preferences', requireAuth, (req, res) => {
    const row = db.prepare('SELECT preferences FROM users WHERE id = ?').get(req.user.id);
    res.json({ preferences: parseUserPreferences(row?.preferences) });
  });

  router.put('/preferences', requireAuth, (req, res) => {
    const row = db.prepare('SELECT preferences FROM users WHERE id = ?').get(req.user.id);
    const current = parseUserPreferences(row?.preferences);
    const next = sanitizeUserPreferences(req.body || {}, current);
    db.prepare("UPDATE users SET preferences = ?, updated_at = datetime('now') WHERE id = ?").run(
      JSON.stringify(next),
      req.user.id
    );
    res.json({ preferences: next });
  });

  router.patch('/profile', requireAuth, (req, res) => {
    const username =
      req.body?.username !== undefined
        ? String(req.body.username).trim()
        : req.user.username;
    const email =
      req.body?.email !== undefined
        ? String(req.body.email).trim().toLowerCase()
        : req.user.email;

    if (!/^[a-zA-Z0-9_-]{3,32}$/.test(username)) {
      return res.status(400).json({
        error: 'Username must be 3–32 characters using letters, numbers, underscores, or hyphens.',
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const conflict = db
      .prepare('SELECT id FROM users WHERE (username = ? OR email = ?) AND id != ? LIMIT 1')
      .get(username, email, req.user.id);
    if (conflict) {
      return res.status(409).json({ error: 'That username or email is already taken.' });
    }

    db.prepare("UPDATE users SET username = ?, email = ?, updated_at = datetime('now') WHERE id = ?").run(
      username,
      email,
      req.user.id
    );

    const updated = db
      .prepare('SELECT id, username, email, role, is_active, preferences, created_at FROM users WHERE id = ?')
      .get(req.user.id);

    res.json({
      user: {
        ...updated,
        is_active: Boolean(updated.is_active),
        preferences: parseUserPreferences(updated.preferences),
      },
    });
  });

  router.patch('/password', requireAuth, (req, res) => {
    const currentPassword = String(req.body?.current_password || '');
    const newPassword = String(req.body?.new_password || '');
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    if (!row || !bcrypt.compareSync(currentPassword, row.password_hash)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    const hash = bcrypt.hashSync(newPassword, 10);
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
      hash,
      req.user.id
    );
    res.json({ ok: true });
  });

  return router;
}
