import crypto from 'node:crypto';
import { COOKIE_SECURE, SESSION_COOKIE_NAME, SESSION_TTL_DAYS } from '../config.js';
import { hasAdminUser } from '../db/database.js';
import { parseUserPreferences } from '../services/userPreferences.js';

export function hashSessionToken(token, secret) {
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

export function createSession(db, userId, secret) {
  const token = crypto.randomBytes(32).toString('hex');
  const id = hashSessionToken(token, secret);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)').run(
    id,
    userId,
    expiresAt
  );
  return { token, expiresAt };
}

export function deleteSession(db, token, secret) {
  if (!token) return;
  const id = hashSessionToken(token, secret);
  db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
}

export function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
  });
}

export function attachUser(db, secret) {
  return (req, _res, next) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    req.user = null;
    if (!token) return next();

    const id = hashSessionToken(token, secret);
    const row = db
      .prepare(
        `SELECT u.id, u.username, u.email, u.role, u.is_active, u.preferences, u.created_at, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.id = ?`
      )
      .get(id);

    if (!row) return next();

    if (new Date(row.expires_at).getTime() <= Date.now() || !row.is_active) {
      db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
      return next();
    }

    req.user = {
      id: row.id,
      username: row.username,
      email: row.email,
      role: row.role,
      is_active: Boolean(row.is_active),
      preferences: parseUserPreferences(row.preferences),
      created_at: row.created_at,
    };
    next();
  };
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
}

export function requireSetupComplete(db) {
  return (_req, res, next) => {
    if (!hasAdminUser(db)) {
      return res.status(503).json({
        error: 'Initial setup has not been completed yet.',
        setup_required: true,
      });
    }
    next();
  };
}
