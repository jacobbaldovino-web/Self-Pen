import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { getDataDir, getUploadsDir } from '../config.js';
import { seedDefaultSettings } from '../services/settings.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

export function initDatabase() {
  const dataDir = getDataDir();
  const uploadsDir = getUploadsDir();
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });

  const dbPath = path.join(dataDir, 'selfpen.db');
  const db = new Database(dbPath);
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schema);

  seedDefaultSettings(db);
  migrateUsersPreferences(db);
  migratePensLayoutConstraint(db);
  migratePensExternalResources(db);
  maybeSeedEnvAdmin(db);
  pruneExpiredSessions(db);

  return db;
}

function migrateUsersPreferences(db) {
  const cols = db.prepare("PRAGMA table_info('users')").all();
  const names = new Set(cols.map((c) => c.name));
  if (!names.has('preferences')) {
    db.exec("ALTER TABLE users ADD COLUMN preferences TEXT NOT NULL DEFAULT '{}'");
  }
}

function migratePensExternalResources(db) {
  const cols = db.prepare("PRAGMA table_info('pens')").all();
  const names = new Set(cols.map((c) => c.name));
  if (!names.has('external_css')) {
    db.exec("ALTER TABLE pens ADD COLUMN external_css TEXT NOT NULL DEFAULT '[]'");
  }
  if (!names.has('external_js')) {
    db.exec("ALTER TABLE pens ADD COLUMN external_js TEXT NOT NULL DEFAULT '[]'");
  }
}

function migratePensLayoutConstraint(db) {
  const row = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'pens'")
    .get();
  if (!row || !row.sql || row.sql.includes("'quad'")) return;

  db.exec(`
    PRAGMA foreign_keys = OFF;
    BEGIN TRANSACTION;
    CREATE TABLE pens_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL DEFAULT 'Untitled Pen',
      description TEXT NOT NULL DEFAULT '',
      html TEXT NOT NULL DEFAULT '',
      css TEXT NOT NULL DEFAULT '',
      js TEXT NOT NULL DEFAULT '',
      layout TEXT NOT NULL DEFAULT 'left' CHECK (layout IN ('left', 'right', 'top', 'quad', 'tabs')),
      visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'unlisted', 'private')),
      external_css TEXT NOT NULL DEFAULT '[]',
      external_js TEXT NOT NULL DEFAULT '[]',
      forked_from_slug TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    INSERT INTO pens_new (id, slug, user_id, title, description, html, css, js, layout, visibility, forked_from_slug, created_at, updated_at)
    SELECT id, slug, user_id, title, description, html, css, js, layout, visibility, forked_from_slug, created_at, updated_at FROM pens;
    DROP TABLE pens;
    ALTER TABLE pens_new RENAME TO pens;
    CREATE INDEX IF NOT EXISTS idx_pens_user_id ON pens(user_id);
    CREATE INDEX IF NOT EXISTS idx_pens_visibility ON pens(visibility);
    CREATE INDEX IF NOT EXISTS idx_pens_updated_at ON pens(updated_at DESC);
    COMMIT;
    PRAGMA foreign_keys = ON;
  `);
}

export function hasAdminUser(db) {
  const row = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  return Boolean(row);
}

export function pruneExpiredSessions(db) {
  db.prepare("DELETE FROM sessions WHERE datetime(expires_at) <= datetime('now')").run();
}

function maybeSeedEnvAdmin(db) {
  if (hasAdminUser(db)) return;
  const username = (process.env.ADMIN_USERNAME || '').trim();
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!username || !email || password.length < 8) return;

  const hash = bcrypt.hashSync(password, 10);
  db.prepare(
    "INSERT OR IGNORE INTO users (username, email, password_hash, role, is_active) VALUES (?, ?, ?, 'admin', 1)"
  ).run(username, email, hash);
}
