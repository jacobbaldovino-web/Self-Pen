import express from 'express';
import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import { requireAdmin } from '../middleware/auth.js';
import { uploadBrandingAsset } from '../middleware/upload.js';
import { getAdminSettings, getPublicSettings, saveSettings } from '../services/settings.js';
import { THEME_PRESETS } from '../services/themes.js';

function activeAdminCount(db) {
  return db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_active = 1")
    .get().count;
}

export function createAdminRouter(db) {
  const router = express.Router();
  router.use(requireAdmin);

  // Overview stats
  router.get('/stats', (_req, res) => {
    const totalUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
    const activeUsers = db
      .prepare('SELECT COUNT(*) AS count FROM users WHERE is_active = 1')
      .get().count;
    const totalPens = db.prepare('SELECT COUNT(*) AS count FROM pens').get().count;
    const publicPens = db
      .prepare("SELECT COUNT(*) AS count FROM pens WHERE visibility = 'public'")
      .get().count;
    const unlistedPens = db
      .prepare("SELECT COUNT(*) AS count FROM pens WHERE visibility = 'unlisted'")
      .get().count;
    const privatePens = db
      .prepare("SELECT COUNT(*) AS count FROM pens WHERE visibility = 'private'")
      .get().count;
    const activeInvites = db
      .prepare(
        `SELECT COUNT(*) AS count FROM invites
         WHERE is_active = 1 AND uses_count < max_uses
           AND (expires_at IS NULL OR datetime(expires_at) > datetime('now'))`
      )
      .get().count;

    res.json({
      users: { total: totalUsers, active: activeUsers },
      pens: {
        total: totalPens,
        public: publicPens,
        unlisted: unlistedPens,
        private: privatePens,
      },
      invites: { active: activeInvites },
    });
  });

  // Users management
  router.get('/users', (req, res) => {
    const q = String(req.query.q || '').trim();
    let sql = `
      SELECT u.id, u.username, u.email, u.role, u.is_active, u.created_at, u.updated_at,
             COUNT(p.id) AS pen_count
      FROM users u
      LEFT JOIN pens p ON p.user_id = u.id
    `;
    const params = [];
    if (q) {
      sql += ' WHERE u.username LIKE ? OR u.email LIKE ?';
      params.push(`%${q}%`, `%${q}%`);
    }
    sql += ' GROUP BY u.id ORDER BY u.created_at DESC';

    const rows = db.prepare(sql).all(...params);
    res.json({
      users: rows.map((u) => ({ ...u, is_active: Boolean(u.is_active) })),
    });
  });

  router.post('/users', (req, res) => {
    const username = String(req.body?.username || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const role = req.body?.role === 'admin' ? 'admin' : 'user';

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

    const exists = db
      .prepare('SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1')
      .get(username, email);
    if (exists) {
      return res.status(409).json({ error: 'A user with that username or email already exists.' });
    }

    const hash = bcrypt.hashSync(password, 10);
    const info = db
      .prepare(
        'INSERT INTO users (username, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)'
      )
      .run(username, email, hash, role);

    const user = db
      .prepare('SELECT id, username, email, role, is_active, created_at FROM users WHERE id = ?')
      .get(info.lastInsertRowid);

    res.status(201).json({
      user: { ...user, is_active: Boolean(user.is_active), pen_count: 0 },
    });
  });

  router.patch('/users/:id', (req, res) => {
    const targetId = Number(req.params.id);
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
    if (!target) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const nextRole =
      req.body?.role === 'admin' || req.body?.role === 'user' ? req.body.role : target.role;
    const nextActive =
      typeof req.body?.is_active === 'boolean' ? (req.body.is_active ? 1 : 0) : target.is_active;

    const wasActiveAdmin = target.role === 'admin' && Boolean(target.is_active);
    const willBeActiveAdmin = nextRole === 'admin' && Boolean(nextActive);

    if (wasActiveAdmin && !willBeActiveAdmin && activeAdminCount(db) <= 1) {
      return res.status(400).json({
        error: 'Cannot demote or disable the last active administrator.',
      });
    }

    if (req.body?.password !== undefined && String(req.body.password).length > 0) {
      const pw = String(req.body.password);
      if (pw.length < 8) {
        return res.status(400).json({ error: 'New password must be at least 8 characters.' });
      }
      const hash = bcrypt.hashSync(pw, 10);
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, targetId);
    }

    db.prepare(
      "UPDATE users SET role = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(nextRole, nextActive, targetId);

    if (!nextActive) {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
    }

    const updated = db
      .prepare('SELECT id, username, email, role, is_active, created_at FROM users WHERE id = ?')
      .get(targetId);

    res.json({
      user: { ...updated, is_active: Boolean(updated.is_active) },
    });
  });

  router.delete('/users/:id', (req, res) => {
    const targetId = Number(req.params.id);
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
    if (!target) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (target.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own account while signed in.' });
    }
    if (target.role === 'admin' && Boolean(target.is_active) && activeAdminCount(db) <= 1) {
      return res.status(400).json({ error: 'Cannot delete the last active administrator.' });
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
    res.json({ ok: true });
  });

  // Settings
  router.get('/settings', (_req, res) => {
    res.json({
      settings: getAdminSettings(db),
      themes: THEME_PRESETS,
    });
  });

  router.put('/settings', (req, res) => {
    saveSettings(db, req.body || {});
    res.json({
      settings: getAdminSettings(db),
      public_config: getPublicSettings(db),
    });
  });

  // Logo & Favicon uploads
  router.post('/upload/:kind', (req, res) => {
    const kind = req.params.kind;
    if (kind !== 'logo' && kind !== 'favicon') {
      return res.status(400).json({ error: 'Upload kind must be logo or favicon.' });
    }
    uploadBrandingAsset.single('file')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'Upload failed.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'No image file provided.' });
      }
      const url = `/uploads/${req.file.filename}`;
      const field = kind === 'favicon' ? 'favicon_url' : 'logo_url';
      saveSettings(db, { [field]: url });
      res.json({
        url,
        settings: getAdminSettings(db),
        public_config: getPublicSettings(db),
      });
    });
  });

  // Invite codes
  router.get('/invites', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT i.*, u.username AS created_by_username
         FROM invites i
         LEFT JOIN users u ON u.id = i.created_by
         ORDER BY i.created_at DESC`
      )
      .all();
    res.json({
      invites: rows.map((row) => ({ ...row, is_active: Boolean(row.is_active) })),
    });
  });

  router.post('/invites', (req, res) => {
    const label = String(req.body?.label || '').trim().slice(0, 80);
    const maxUses = Math.max(1, Math.min(500, Math.round(Number(req.body?.max_uses) || 1)));
    let expiresAt = null;
    if (req.body?.expires_in_days) {
      const days = Math.max(1, Math.min(365, Number(req.body.expires_in_days)));
      expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    }
    const code = `sp_${nanoid(10)}`;

    const info = db
      .prepare(
        'INSERT INTO invites (code, label, created_by, max_uses, expires_at, is_active) VALUES (?, ?, ?, ?, ?, 1)'
      )
      .run(code, label, req.user.id, maxUses, expiresAt);

    const invite = db
      .prepare(
        `SELECT i.*, u.username AS created_by_username
         FROM invites i
         LEFT JOIN users u ON u.id = i.created_by
         WHERE i.id = ?`
      )
      .get(info.lastInsertRowid);

    res.status(201).json({ invite: { ...invite, is_active: Boolean(invite.is_active) } });
  });

  router.delete('/invites/:id', (req, res) => {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM invites WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Invite not found.' });
    }
    res.json({ ok: true });
  });

  return router;
}
