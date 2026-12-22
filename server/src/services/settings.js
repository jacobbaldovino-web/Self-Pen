import { VALID_THEME_IDS } from './themes.js';

export const DEFAULT_STARTER_HTML = `<div class="card">
  <div class="badge">Self-Pen</div>
  <h1>Hello, World</h1>
  <p>Edit HTML, CSS, and JS to see live changes here.</p>
  <button id="helloBtn" type="button">Say Hello</button>
</div>`;

export const DEFAULT_STARTER_CSS = `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, -apple-system, sans-serif;
  background: #f8f7f4;
  color: #2e353b;
}

.card {
  width: min(90vw, 340px);
  padding: 2rem;
  text-align: center;
  background: #ffffff;
  border: 1px solid #e2dfd7;
  border-radius: 14px;
}

.badge {
  display: inline-block;
  margin-bottom: 0.75rem;
  padding: 0.25rem 0.65rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: #546e64;
  background: #e7f0ec;
  border-radius: 999px;
}

h1 {
  margin: 0 0 0.5rem;
  font-size: 1.5rem;
}

p {
  margin: 0 0 1.25rem;
  font-size: 0.95rem;
  color: #646c73;
  line-height: 1.5;
}

button {
  padding: 0.6rem 1.25rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: #ffffff;
  background: #6f8f83;
  border: none;
  border-radius: 8px;
  cursor: pointer;
}

button:hover {
  background: #5b786d;
}`;

export const DEFAULT_STARTER_JS = `const btn = document.getElementById('helloBtn');
let count = 0;

btn.addEventListener('click', () => {
  count += 1;
  btn.textContent = count === 1 ? 'Hello again!' : \`Clicked \${count} times\`;
  console.log(\`Button clicked (\${count})\`);
});`;

export const DEFAULT_SETTINGS = {
  // Branding & theme
  site_name: 'Self-Pen',
  site_tagline: 'A calm, self-hosted playground for HTML, CSS, and JS.',
  logo_url: '',
  favicon_url: '',
  theme_preset: 'sage-linen',
  custom_accent: '',

  // Auth & access
  registration_mode: 'invite', // 'open' | 'invite' | 'admin_only'
  allow_guests: true,
  allow_guest_explore: true,

  // Editor defaults
  default_layout: 'left', // 'left' | 'top' | 'tabs'
  auto_run: true,
  starter_html: DEFAULT_STARTER_HTML,
  starter_css: DEFAULT_STARTER_CSS,
  starter_js: DEFAULT_STARTER_JS,

  // Content & links
  welcome_message: '',
  login_message: 'Sign in to save, fork, and share your pens.',
  footer_links: [],

  // Optional AI syntax helper (off by default, API key kept server-side only)
  ai_enabled: false,
  ai_allow_guests: false,
  ai_base_url: 'http://localhost:11434/v1',
  ai_api_key: '',
  ai_model: 'llama3.2',
  ai_rate_limit_per_min: 10,
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function getAllSettings(db) {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const merged = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, row.key)) {
      try {
        merged[row.key] = JSON.parse(row.value);
      } catch {
        merged[row.key] = DEFAULT_SETTINGS[row.key];
      }
    }
  }
  return merged;
}

export function getPublicSettings(db) {
  const all = getAllSettings(db);
  return {
    site_name: all.site_name,
    site_tagline: all.site_tagline,
    logo_url: all.logo_url,
    favicon_url: all.favicon_url,
    theme_preset: all.theme_preset,
    custom_accent: all.custom_accent,
    registration_mode: all.registration_mode,
    allow_guests: Boolean(all.allow_guests),
    allow_guest_explore: Boolean(all.allow_guest_explore),
    default_layout: all.default_layout,
    auto_run: Boolean(all.auto_run),
    starter_html: all.starter_html,
    starter_css: all.starter_css,
    starter_js: all.starter_js,
    welcome_message: all.welcome_message,
    login_message: all.login_message,
    footer_links: Array.isArray(all.footer_links) ? all.footer_links : [],
    ai_enabled: Boolean(all.ai_enabled),
    ai_allow_guests: Boolean(all.ai_allow_guests),
    ai_model: all.ai_enabled ? all.ai_model : '',
  };
}

export function getAdminSettings(db) {
  const all = getAllSettings(db);
  return {
    ...all,
    ai_api_key_set: Boolean(all.ai_api_key),
    ai_api_key: '', // Never send stored secret back to the browser
  };
}

function sanitizeUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'http:' || u.protocol === 'https:') return trimmed;
  } catch {
    return '';
  }
  return '';
}

export function saveSettings(db, patch = {}) {
  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  const current = getAllSettings(db);
  const updates = {};

  if (typeof patch.site_name === 'string') {
    updates.site_name = patch.site_name.trim().slice(0, 60) || 'Self-Pen';
  }
  if (typeof patch.site_tagline === 'string') {
    updates.site_tagline = patch.site_tagline.trim().slice(0, 160);
  }
  if (patch.logo_url !== undefined) {
    updates.logo_url = sanitizeUrl(patch.logo_url);
  }
  if (patch.favicon_url !== undefined) {
    updates.favicon_url = sanitizeUrl(patch.favicon_url);
  }
  if (typeof patch.theme_preset === 'string' && VALID_THEME_IDS.has(patch.theme_preset)) {
    updates.theme_preset = patch.theme_preset;
  }
  if (typeof patch.custom_accent === 'string') {
    const val = patch.custom_accent.trim();
    updates.custom_accent = HEX_COLOR_RE.test(val) ? val : '';
  }
  if (['open', 'invite', 'admin_only'].includes(patch.registration_mode)) {
    updates.registration_mode = patch.registration_mode;
  }
  if (typeof patch.allow_guests === 'boolean') {
    updates.allow_guests = patch.allow_guests;
  }
  if (typeof patch.allow_guest_explore === 'boolean') {
    updates.allow_guest_explore = patch.allow_guest_explore;
  }
  if (['left', 'right', 'top', 'quad', 'tabs'].includes(patch.default_layout)) {
    updates.default_layout = patch.default_layout;
  }
  if (typeof patch.auto_run === 'boolean') {
    updates.auto_run = patch.auto_run;
  }
  if (typeof patch.starter_html === 'string') {
    updates.starter_html = patch.starter_html.slice(0, 50000);
  }
  if (typeof patch.starter_css === 'string') {
    updates.starter_css = patch.starter_css.slice(0, 50000);
  }
  if (typeof patch.starter_js === 'string') {
    updates.starter_js = patch.starter_js.slice(0, 50000);
  }
  if (typeof patch.welcome_message === 'string') {
    updates.welcome_message = patch.welcome_message.trim().slice(0, 300);
  }
  if (typeof patch.login_message === 'string') {
    updates.login_message = patch.login_message.trim().slice(0, 300);
  }
  if (Array.isArray(patch.footer_links)) {
    updates.footer_links = patch.footer_links
      .slice(0, 10)
      .map((item) => ({
        label: typeof item?.label === 'string' ? item.label.trim().slice(0, 40) : '',
        url: sanitizeUrl(item?.url || ''),
      }))
      .filter((item) => item.label && item.url);
  }

  // AI settings
  if (typeof patch.ai_enabled === 'boolean') {
    updates.ai_enabled = patch.ai_enabled;
  }
  if (typeof patch.ai_allow_guests === 'boolean') {
    updates.ai_allow_guests = patch.ai_allow_guests;
  }
  if (typeof patch.ai_base_url === 'string') {
    const cleaned = patch.ai_base_url.trim().replace(/\/+$/, '');
    if (!cleaned) {
      updates.ai_base_url = '';
    } else {
      try {
        const parsed = new URL(cleaned);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          updates.ai_base_url = cleaned;
        }
      } catch {
        // Ignore invalid URL
      }
    }
  }
  if (typeof patch.ai_model === 'string') {
    updates.ai_model = patch.ai_model.trim().slice(0, 120);
  }
  if (patch.ai_clear_key === true) {
    updates.ai_api_key = '';
  } else if (typeof patch.ai_api_key === 'string' && patch.ai_api_key.trim().length > 0) {
    updates.ai_api_key = patch.ai_api_key.trim().slice(0, 300);
  }
  if (patch.ai_rate_limit_per_min !== undefined) {
    const num = Number(patch.ai_rate_limit_per_min);
    if (Number.isFinite(num)) {
      updates.ai_rate_limit_per_min = Math.max(1, Math.min(60, Math.round(num)));
    }
  }

  const tx = db.transaction(() => {
    for (const [k, v] of Object.entries(updates)) {
      upsert.run(k, JSON.stringify(v));
    }
  });
  tx();

  return { ...current, ...updates };
}

export function seedDefaultSettings(db) {
  const insertIgnore = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  const tx = db.transaction(() => {
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
      insertIgnore.run(k, JSON.stringify(v));
    }
  });
  tx();
}
