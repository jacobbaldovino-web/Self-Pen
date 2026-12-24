import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../src/app.js';

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'selfpen-test-'));
}

async function startTestServer() {
  const dataDir = makeTempDir();
  process.env.DATA_DIR = dataDir;
  const { app, db } = createApp({ secret: 'test-secret-key-that-is-plenty-long-123456' });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  async function req(urlPath, { method = 'GET', body, cookie } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.get('set-cookie');
    const data = await res.json().catch(() => null);
    return {
      status: res.status,
      data,
      cookie: setCookie ? setCookie.split(';')[0] : cookie,
    };
  }

  return {
    req,
    db,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      db.close();
      fs.rmSync(dataDir, { recursive: true, force: true });
    },
  };
}

test('full Self-Pen lifecycle: setup, auth modes, invites, pens, admin, and AI helper gate', async () => {
  const srv = await startTestServer();
  try {
    // 1. Fresh instance requires setup
    const status1 = await srv.req('/api/setup/status');
    assert.equal(status1.status, 200);
    assert.equal(status1.data.setup_required, true);

    const blocked = await srv.req('/api/pens');
    assert.equal(blocked.status, 503);

    // 2. Complete setup
    const setupRes = await srv.req('/api/setup/complete', {
      method: 'POST',
      body: {
        username: 'owner',
        email: 'owner@example.com',
        password: 'password123',
        site_name: 'My Self-Pen',
        theme_preset: 'dusty-rose',
        registration_mode: 'invite',
        allow_guests: true,
      },
    });
    assert.equal(setupRes.status, 201);
    assert.equal(setupRes.data.user.role, 'admin');
    const adminCookie = setupRes.cookie;
    assert.ok(adminCookie);

    // Setup cannot be run a second time
    const setupAgain = await srv.req('/api/setup/complete', {
      method: 'POST',
      body: { username: 'hacker', email: 'h@example.com', password: 'password123' },
    });
    assert.equal(setupAgain.status, 409);

    // 3. Invite-only signup enforcement
    const noInvite = await srv.req('/api/auth/register', {
      method: 'POST',
      body: { username: 'bob', email: 'bob@example.com', password: 'password123' },
    });
    assert.equal(noInvite.status, 400);

    // Admin creates invite
    const invRes = await srv.req('/api/admin/invites', {
      method: 'POST',
      cookie: adminCookie,
      body: { label: 'Single', max_uses: 1 },
    });
    assert.equal(invRes.status, 201);
    const code = invRes.data.invite.code;

    // Register with valid invite
    const bobRes = await srv.req('/api/auth/register', {
      method: 'POST',
      body: { username: 'bob', email: 'bob@example.com', password: 'password123', invite_code: code },
    });
    assert.equal(bobRes.status, 201);
    const bobCookie = bobRes.cookie;

    // Exhausted invite fails
    const reused = await srv.req('/api/auth/register', {
      method: 'POST',
      body: { username: 'carol', email: 'carol@example.com', password: 'password123', invite_code: code },
    });
    assert.equal(reused.status, 400);

    // 4. Pen CRUD, visibility, and forking
    const pubPen = await srv.req('/api/pens', {
      method: 'POST',
      cookie: bobCookie,
      body: {
        title: 'Public Card',
        html: '<p>Hi</p>',
        css: '',
        js: '',
        layout: 'quad',
        visibility: 'public',
        external_css: ['https://cdn.example.com/lib.css', 'javascript:alert(1)'],
        external_js: ['https://cdn.example.com/lib.js'],
      },
    });
    assert.equal(pubPen.status, 201);
    assert.equal(pubPen.data.pen.layout, 'quad');
    assert.deepEqual(pubPen.data.pen.external_css, ['https://cdn.example.com/lib.css']);
    assert.deepEqual(pubPen.data.pen.external_js, ['https://cdn.example.com/lib.js']);

    const privPen = await srv.req('/api/pens', {
      method: 'POST',
      cookie: bobCookie,
      body: { title: 'Secret Draft', html: '<p>Secret</p>', visibility: 'private' },
    });
    assert.equal(privPen.status, 201);

    // Guest sees public pen but not private pen
    const guestExplore = await srv.req('/api/pens');
    assert.equal(guestExplore.status, 200);
    assert.equal(guestExplore.data.pens.length, 1);

    const guestPriv = await srv.req(`/api/pens/${privPen.data.pen.slug}`);
    assert.equal(guestPriv.status, 401);

    // Admin forks bob's public pen
    const forkRes = await srv.req(`/api/pens/${pubPen.data.pen.slug}/fork`, {
      method: 'POST',
      cookie: adminCookie,
      body: {},
    });
    assert.equal(forkRes.status, 201);
    assert.equal(forkRes.data.pen.forked_from_slug, pubPen.data.pen.slug);

    // 5. Last-admin protection
    const demoteSelf = await srv.req(`/api/admin/users/${setupRes.data.user.id}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { role: 'user' },
    });
    assert.equal(demoteSelf.status, 400);

    // 6. AI helper disabled by default
    const aiDisabled = await srv.req('/api/ai/hint', {
      method: 'POST',
      cookie: adminCookie,
      body: { language: 'js', error: 'SyntaxError' },
    });
    assert.equal(aiDisabled.status, 404);

    // 7. Admin settings update persists branding & theme & hides AI API key
    const putSettings = await srv.req('/api/admin/settings', {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        site_name: 'Studio Pen',
        theme_preset: 'periwinkle-mist',
        ai_api_key: 'sk-secret-value-1234',
      },
    });
    assert.equal(putSettings.status, 200);
    assert.equal(putSettings.data.public_config.site_name, 'Studio Pen');
    assert.equal(putSettings.data.settings.ai_api_key_set, true);
    assert.equal(putSettings.data.settings.ai_api_key, '');

    // 8. Cloud-synced user preferences & profile update
    const prefRes = await srv.req('/api/auth/preferences', {
      method: 'PUT',
      cookie: bobCookie,
      body: {
        layout: 'quad',
        auto_semicolon: true,
        word_wrap: true,
        font_size: 15,
        tab_size: 4,
        theme_override: 'lavender-slate',
      },
    });
    assert.equal(prefRes.status, 200);
    assert.equal(prefRes.data.preferences.layout, 'quad');
    assert.equal(prefRes.data.preferences.font_size, 15);
    assert.equal(prefRes.data.preferences.tab_size, 4);
    assert.equal(prefRes.data.preferences.theme_override, 'lavender-slate');

    const getPref = await srv.req('/api/auth/preferences', { cookie: bobCookie });
    assert.equal(getPref.status, 200);
    assert.equal(getPref.data.preferences.auto_semicolon, true);

    const profileRes = await srv.req('/api/auth/profile', {
      method: 'PATCH',
      cookie: bobCookie,
      body: { username: 'bobby', email: 'bobby@example.com' },
    });
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.data.user.username, 'bobby');
    assert.equal(profileRes.data.user.preferences.theme_override, 'lavender-slate');
  } finally {
    await srv.close();
  }
});
