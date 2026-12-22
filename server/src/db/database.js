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
  maybeSeedEnvAdmin(db);
  pruneExpiredSessions(db);

  return db;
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
