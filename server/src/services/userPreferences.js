import { VALID_THEME_IDS } from './themes.js';

export const VALID_LAYOUTS = new Set(['left', 'right', 'top', 'quad', 'tabs']);

export const DEFAULT_USER_PREFERENCES = {
  layout: null, // null = inherit site default
  auto_run: null, // null = inherit site default
  auto_semicolon: false,
  word_wrap: false,
  font_size: 13,
  tab_size: 2,
  theme_override: '', // '' = inherit site default
};

export function parseUserPreferences(raw) {
  if (!raw) return { ...DEFAULT_USER_PREFERENCES };
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_USER_PREFERENCES };
    return sanitizeUserPreferences({ ...DEFAULT_USER_PREFERENCES, ...parsed });
  } catch {
    return { ...DEFAULT_USER_PREFERENCES };
  }
}

export function sanitizeUserPreferences(input = {}, current = DEFAULT_USER_PREFERENCES) {
  const out = { ...DEFAULT_USER_PREFERENCES, ...current };

  if (input.layout === null || input.layout === '') {
    out.layout = null;
  } else if (VALID_LAYOUTS.has(input.layout)) {
    out.layout = input.layout;
  }

  if (input.auto_run === null) {
    out.auto_run = null;
  } else if (typeof input.auto_run === 'boolean') {
    out.auto_run = input.auto_run;
  }

  if (typeof input.auto_semicolon === 'boolean') {
    out.auto_semicolon = input.auto_semicolon;
  }

  if (typeof input.word_wrap === 'boolean') {
    out.word_wrap = input.word_wrap;
  }

  if (input.font_size !== undefined) {
    const num = Number(input.font_size);
    if (Number.isFinite(num)) {
      out.font_size = Math.max(11, Math.min(20, Math.round(num)));
    }
  }

  if (input.tab_size !== undefined) {
    const ts = Number(input.tab_size);
    if (ts === 2 || ts === 4) {
      out.tab_size = ts;
    }
  }

  if (input.theme_override === '' || input.theme_override === null) {
    out.theme_override = '';
  } else if (typeof input.theme_override === 'string' && VALID_THEME_IDS.has(input.theme_override)) {
    out.theme_override = input.theme_override;
  }

  return out;
}
