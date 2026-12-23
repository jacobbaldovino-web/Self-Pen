import express from 'express';
import { nanoid } from 'nanoid';
import { requireAuth } from '../middleware/auth.js';
import { getAllSettings } from '../services/settings.js';

const VALID_LAYOUTS = new Set(['left', 'right', 'top', 'quad', 'tabs']);
const VALID_VISIBILITIES = new Set(['public', 'unlisted', 'private']);

function parseUrlList(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((u) => typeof u === 'string') : [];
  } catch {
    return [];
  }
}

function sanitizeUrlList(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const out = [];
  for (const item of value) {
    if (out.length >= 20) break;
    const trimmed = String(item || '').trim().slice(0, 500);
    if (!trimmed || seen.has(trimmed)) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        seen.add(trimmed);
        out.push(trimmed);
      }
    } catch {
      // Skip invalid URLs
    }
  }
  return out;
}

function formatPenRow(row) {
  return {
    id: row.id,
    slug: row.slug,
    user_id: row.user_id,
    author: row.author_username || null,
    title: row.title,
    description: row.description,
    html: row.html,
    css: row.css,
    js: row.js,
    layout: row.layout,
    visibility: row.visibility,
    external_css: parseUrlList(row.external_css),
    external_js: parseUrlList(row.external_js),
    forked_from_slug: row.forked_from_slug,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function createPensRouter(db) {
  const router = express.Router();

  // Public explore feed
  router.get('/', (req, res) => {
    const settings = getAllSettings(db);
    if (!req.user && (!settings.allow_guests || !settings.allow_guest_explore)) {
      return res.status(401).json({ error: 'Please sign in to explore pens.' });
    }

    const q = String(req.query.q || '').trim();
    const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 24));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    let where = "p.visibility = 'public'";
    const params = [];
    if (q) {
      where += ' AND (p.title LIKE ? OR p.description LIKE ? OR u.username LIKE ?)';
      const pattern = `%${q}%`;
      params.push(pattern, pattern, pattern);
    }

    const total = db
      .prepare(`SELECT COUNT(*) AS count FROM pens p JOIN users u ON u.id = p.user_id WHERE ${where}`)
      .get(...params).count;

    const rows = db
      .prepare(
        `SELECT p.*, u.username AS author_username
         FROM pens p
         JOIN users u ON u.id = p.user_id
         WHERE ${where}
         ORDER BY p.updated_at DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);

    res.json({
      pens: rows.map(formatPenRow),
      total,
      limit,
      offset,
    });
  });

  // Current user's pens
  router.get('/mine', requireAuth, (req, res) => {
    const q = String(req.query.q || '').trim();
    const visibility = String(req.query.visibility || '').trim();

    let where = 'p.user_id = ?';
    const params = [req.user.id];

    if (VALID_VISIBILITIES.has(visibility)) {
      where += ' AND p.visibility = ?';
      params.push(visibility);
    }
    if (q) {
      where += ' AND (p.title LIKE ? OR p.description LIKE ?)';
      const pattern = `%${q}%`;
      params.push(pattern, pattern);
    }

    const rows = db
      .prepare(
        `SELECT p.*, u.username AS author_username
         FROM pens p
         JOIN users u ON u.id = p.user_id
         WHERE ${where}
         ORDER BY p.updated_at DESC`
      )
      .all(...params);

    res.json({ pens: rows.map(formatPenRow) });
  });

  // Fetch single pen by slug
  router.get('/:slug', (req, res) => {
    const settings = getAllSettings(db);
    const row = db
      .prepare(
        `SELECT p.*, u.username AS author_username
         FROM pens p
         JOIN users u ON u.id = p.user_id
         WHERE p.slug = ?
         LIMIT 1`
      )
      .get(req.params.slug);

    if (!row) {
      return res.status(404).json({ error: 'Pen not found.' });
    }

    const isOwner = req.user && req.user.id === row.user_id;
    const isAdmin = req.user && req.user.role === 'admin';

    if (row.visibility === 'private' && !isOwner && !isAdmin) {
      return res.status(req.user ? 403 : 401).json({
        error: req.user ? 'This pen is private.' : 'Sign in to view this private pen.',
      });
    }

    if (!req.user && !settings.allow_guests) {
      return res.status(401).json({ error: 'Please sign in to view pens.' });
    }

    res.json({ pen: formatPenRow(row) });
  });

  // Create pen
  router.post('/', requireAuth, (req, res) => {
    const title = String(req.body?.title || 'Untitled Pen').trim().slice(0, 100) || 'Untitled Pen';
    const description = String(req.body?.description || '').trim().slice(0, 400);
    const html = String(req.body?.html || '').slice(0, 200000);
    const css = String(req.body?.css || '').slice(0, 200000);
    const js = String(req.body?.js || '').slice(0, 200000);
    const layout = VALID_LAYOUTS.has(req.body?.layout) ? req.body.layout : 'left';
    const visibility = VALID_VISIBILITIES.has(req.body?.visibility) ? req.body.visibility : 'public';
    const externalCss = JSON.stringify(sanitizeUrlList(req.body?.external_css));
    const externalJs = JSON.stringify(sanitizeUrlList(req.body?.external_js));
    const slug = nanoid(10);

    const info = db
      .prepare(
        `INSERT INTO pens (slug, user_id, title, description, html, css, js, layout, visibility, external_css, external_js)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(slug, req.user.id, title, description, html, css, js, layout, visibility, externalCss, externalJs);

    const row = db
      .prepare(
        `SELECT p.*, u.username AS author_username
         FROM pens p
         JOIN users u ON u.id = p.user_id
         WHERE p.id = ?`
      )
      .get(info.lastInsertRowid);

    res.status(201).json({ pen: formatPenRow(row) });
  });

  // Update pen
  router.put('/:slug', requireAuth, (req, res) => {
    const existing = db.prepare('SELECT * FROM pens WHERE slug = ?').get(req.params.slug);
    if (!existing) {
      return res.status(404).json({ error: 'Pen not found.' });
    }
    if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You do not have permission to edit this pen.' });
    }

    const title =
      req.body?.title !== undefined
        ? String(req.body.title).trim().slice(0, 100) || 'Untitled Pen'
        : existing.title;
    const description =
      req.body?.description !== undefined
        ? String(req.body.description).trim().slice(0, 400)
        : existing.description;
    const html =
      req.body?.html !== undefined ? String(req.body.html).slice(0, 200000) : existing.html;
    const css =
      req.body?.css !== undefined ? String(req.body.css).slice(0, 200000) : existing.css;
    const js = req.body?.js !== undefined ? String(req.body.js).slice(0, 200000) : existing.js;
    const layout = VALID_LAYOUTS.has(req.body?.layout) ? req.body.layout : existing.layout;
    const visibility = VALID_VISIBILITIES.has(req.body?.visibility)
      ? req.body.visibility
      : existing.visibility;
    const externalCss =
      req.body?.external_css !== undefined
        ? JSON.stringify(sanitizeUrlList(req.body.external_css))
        : existing.external_css || '[]';
    const externalJs =
      req.body?.external_js !== undefined
        ? JSON.stringify(sanitizeUrlList(req.body.external_js))
        : existing.external_js || '[]';

    db.prepare(
      `UPDATE pens
       SET title = ?, description = ?, html = ?, css = ?, js = ?, layout = ?, visibility = ?, external_css = ?, external_js = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(title, description, html, css, js, layout, visibility, externalCss, externalJs, existing.id);

    const row = db
      .prepare(
        `SELECT p.*, u.username AS author_username
         FROM pens p
         JOIN users u ON u.id = p.user_id
         WHERE p.id = ?`
      )
      .get(existing.id);

    res.json({ pen: formatPenRow(row) });
  });

  // Fork pen
  router.post('/:slug/fork', requireAuth, (req, res) => {
    const source = db.prepare('SELECT * FROM pens WHERE slug = ?').get(req.params.slug);
    if (!source) {
      return res.status(404).json({ error: 'Pen not found.' });
    }

    const isOwner = source.user_id === req.user.id;
    const isAdmin = req.user.role === 'admin';
    if (source.visibility === 'private' && !isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Cannot fork a private pen.' });
    }

    const slug = nanoid(10);
    const title = `${source.title} (Fork)`.slice(0, 100);
    const html = req.body?.html !== undefined ? String(req.body.html).slice(0, 200000) : source.html;
    const css = req.body?.css !== undefined ? String(req.body.css).slice(0, 200000) : source.css;
    const js = req.body?.js !== undefined ? String(req.body.js).slice(0, 200000) : source.js;
    const layout = VALID_LAYOUTS.has(req.body?.layout) ? req.body.layout : source.layout;
    const externalCss =
      req.body?.external_css !== undefined
        ? JSON.stringify(sanitizeUrlList(req.body.external_css))
        : source.external_css || '[]';
    const externalJs =
      req.body?.external_js !== undefined
        ? JSON.stringify(sanitizeUrlList(req.body.external_js))
        : source.external_js || '[]';

    const info = db
      .prepare(
        `INSERT INTO pens (slug, user_id, title, description, html, css, js, layout, visibility, external_css, external_js, forked_from_slug)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'public', ?, ?, ?)`
      )
      .run(slug, req.user.id, title, source.description, html, css, js, layout, externalCss, externalJs, source.slug);

    const row = db
      .prepare(
        `SELECT p.*, u.username AS author_username
         FROM pens p
         JOIN users u ON u.id = p.user_id
         WHERE p.id = ?`
      )
      .get(info.lastInsertRowid);

    res.status(201).json({ pen: formatPenRow(row) });
  });

  // Delete pen
  router.delete('/:slug', requireAuth, (req, res) => {
    const existing = db.prepare('SELECT id, user_id FROM pens WHERE slug = ?').get(req.params.slug);
    if (!existing) {
      return res.status(404).json({ error: 'Pen not found.' });
    }
    if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You do not have permission to delete this pen.' });
    }
    db.prepare('DELETE FROM pens WHERE id = ?').run(existing.id);
    res.json({ ok: true });
  });

  return router;
}
