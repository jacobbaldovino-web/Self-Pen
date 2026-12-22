import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');

export function getDataDir() {
  return path.resolve(process.env.DATA_DIR || path.join(ROOT_DIR, 'data'));
}

export function getUploadsDir() {
  return path.join(getDataDir(), 'uploads');
}

export function getSessionSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return process.env.SESSION_SECRET.trim();
  }
  const dataDir = getDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  const secretPath = path.join(dataDir, '.session_secret');
  if (fs.existsSync(secretPath)) {
    const existing = fs.readFileSync(secretPath, 'utf8').trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(secretPath, generated, { mode: 0o600 });
  return generated;
}

export const PORT = Number(process.env.PORT) || 3000;
export const COOKIE_SECURE = String(process.env.COOKIE_SECURE || 'false').toLowerCase() === 'true';
export const SESSION_COOKIE_NAME = 'selfpen_session';
export const SESSION_TTL_DAYS = 14;
export const CLIENT_DIST_DIR = path.join(ROOT_DIR, 'client', 'dist');
