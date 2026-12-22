import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { nanoid } from 'nanoid';
import { getUploadsDir } from '../config.js';

const ALLOWED_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.ico']);
const ALLOWED_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = getUploadsDir();
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const kind = req.params.kind === 'favicon' ? 'favicon' : 'logo';
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const ext = ALLOWED_EXTS.has(rawExt) ? rawExt : '.png';
    cb(null, `${kind}-${nanoid(10)}${ext}`);
  },
});

export const uploadBrandingAsset = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ALLOWED_EXTS.has(ext) && ALLOWED_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, WebP, SVG, or ICO images (max 2MB) are allowed.'));
    }
  },
});
