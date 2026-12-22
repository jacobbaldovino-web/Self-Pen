import express from 'express';
import { getAllSettings } from '../services/settings.js';

const SYSTEM_PROMPT = [
  'You are a concise, friendly syntax tutor inside a small HTML/CSS/JS playground.',
  'Only help with the specific syntax mistake, typo, or console error asked about.',
  'Respond in 1 to 3 short sentences plus at most one tiny corrected snippet if genuinely needed.',
  'Do NOT rewrite the entire file or design extra features.',
].join(' ');

// Simple in-memory sliding window rate limiter keyed by user id or IP
const requestBuckets = new Map();

function checkRateLimit(key, maxPerMin) {
  const now = Date.now();
  const windowStart = now - 60_000;
  const list = (requestBuckets.get(key) || []).filter((ts) => ts > windowStart);
  if (list.length >= maxPerMin) {
    requestBuckets.set(key, list);
    return false;
  }
  list.push(now);
  requestBuckets.set(key, list);
  return true;
}

export function createAiRouter(db) {
  const router = express.Router();

  router.post('/hint', async (req, res) => {
    const settings = getAllSettings(db);
    if (!settings.ai_enabled) {
      return res.status(404).json({ error: 'AI syntax helper is currently disabled.' });
    }

    if (!req.user && !settings.ai_allow_guests) {
      return res.status(401).json({ error: 'Please sign in to use the AI syntax helper.' });
    }

    if (!settings.ai_base_url || !settings.ai_model) {
      return res.status(503).json({
        error: 'AI syntax helper is enabled, but endpoint URL or model is not configured yet.',
      });
    }

    const bucketKey = req.user ? `user:${req.user.id}` : `ip:${req.ip}`;
    if (!checkRateLimit(bucketKey, settings.ai_rate_limit_per_min || 10)) {
      return res.status(429).json({
        error: 'You have reached the hint rate limit for this minute. Please wait a moment.',
      });
    }

    const language = ['html', 'css', 'js'].includes(req.body?.language)
      ? req.body.language
      : 'js';
    const errorMessage = String(req.body?.error || '').trim().slice(0, 600);
    const question = String(req.body?.question || '').trim().slice(0, 300);
    const code = String(req.body?.code || '').slice(0, 3500);

    if (!errorMessage && !question && !code.trim()) {
      return res.status(400).json({ error: 'Please include an error message, question, or code snippet.' });
    }

    const userPromptParts = [`Language: ${language.toUpperCase()}`];
    if (errorMessage) userPromptParts.push(`Error / Warning:\n${errorMessage}`);
    if (question) userPromptParts.push(`Question:\n${question}`);
    if (code.trim()) userPromptParts.push(`Relevant Code:\n\`\`\`${language}\n${code}\n\`\`\``);

    const endpoint = `${settings.ai_base_url.replace(/\/+$/, '')}/chat/completions`;
    const headers = { 'Content-Type': 'application/json' };
    if (settings.ai_api_key) {
      headers.Authorization = `Bearer ${settings.ai_api_key}`;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: settings.ai_model,
          temperature: 0.2,
          max_tokens: 220,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPromptParts.join('\n\n') },
          ],
        }),
      });
      clearTimeout(timeout);

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        return res.status(502).json({
          error: `AI endpoint returned HTTP ${response.status}. Check the endpoint URL, model name, or API key.`,
          detail: text.slice(0, 200),
        });
      }

      const data = await response.json();
      const hint = String(data?.choices?.[0]?.message?.content || '').trim();
      if (!hint) {
        return res.status(502).json({ error: 'AI endpoint returned an empty hint.' });
      }

      res.json({ hint, model: settings.ai_model });
    } catch (err) {
      if (err.name === 'AbortError') {
        return res.status(504).json({ error: 'AI endpoint timed out. Please try again.' });
      }
      return res.status(502).json({
        error: 'Could not reach the configured AI endpoint. Make sure Ollama/LM Studio or the API server is running.',
      });
    }
  });

  return router;
}
