# Self-Pen

A self-hosted, easy-to-install web development testing environment inspired by JSFiddle and CodePen. Designed with a calm, muted-pastel interface, a sandboxed live HTML/CSS/JS preview, built-in offline syntax hints, an optional admin-configured AI syntax helper, and a full Admin Dashboard.

## Features

- **Sandboxed Live Playground**: Edit HTML, CSS, and JS side by side with live auto-updating preview (`sandbox="allow-scripts allow-modals allow-forms allow-popups"` without `allow-same-origin` so user code stays isolated).
- **Built-in Console & Offline Syntax Hints**: Capture `console.log`, `warn`, `error`, and runtime exceptions inside a collapsible console panel, plus instant offline CodeMirror syntax linting for HTML, CSS, and JS.
- **Optional AI Syntax Helper**: Admin-configurable, off by default. Connect any OpenAI-compatible endpoint (local **Ollama** / **LM Studio**, OpenAI, Gemini, OpenRouter, etc.) through the server proxy so API keys stay private. Scoped strictly to short syntax explanations and hints.
- **Save, Fork, Share & Export**: Save pens with `public`, `unlisted`, or `private` visibility, fork existing pens, copy share links, and export any pen as a standalone `.html` file or `.zip` bundle (even as a guest).
- **Admin Dashboard**:
  - Manage user accounts (create, promote/demote, enable/disable, reset password, delete)
  - Configure registration modes (`Open`, `Invite Only`, or `Admin Only`) and guest access
  - Generate and revoke invite links
  - Customize branding (site title, tagline, logo & favicon uploads/URLs)
  - Choose from 5 muted pastel theme presets (**Sage & Linen**, **Dusty Rose**, **Periwinkle Mist**, **Warm Peach**, **Lavender Slate**) or pick a custom accent color
  - Set default editor layout, auto-run behavior, and starter HTML/CSS/JS code
  - Configure custom welcome banner, login message, and footer links
- **Zero External Database**: Uses embedded SQLite stored in `./data/selfpen.db`.

## Quick Start with Docker Compose

```bash
git clone https://github.com/jacobbaldovino-web/Self-Pen self-pen
cd self-pen
docker compose up -d
```

Open `http://localhost:3000`. On first launch, the guided **Setup Wizard** will walk you through creating your admin account, choosing a pastel theme, and setting access rules.

## Quick Start with Node.js

Requires **Node.js 20+**.

```bash
git clone <your-repo-url> self-pen
cd self-pen
npm run install:all
npm run build
npm start
```

Open `http://localhost:3000`.

## Configuration (Optional)

Copy `.env.example` to `.env` if you want to customize ports, storage paths, or seed an admin account headlessly:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port to listen on |
| `DATA_DIR` | `./data` | Persistent directory for SQLite DB, session secret, and uploads |
| `SESSION_SECRET` | *(auto-generated)* | Fixed secret persisted in `DATA_DIR/.session_secret` when omitted |
| `COOKIE_SECURE` | `false` | Set `true` when serving over HTTPS |
| `ADMIN_USERNAME` | *(unset)* | Optional headless admin username (skips Setup Wizard) |
| `ADMIN_EMAIL` | *(unset)* | Optional headless admin email |
| `ADMIN_PASSWORD` | *(unset)* | Optional headless admin password |

## Running Tests

```bash
npm test
```

## License

MIT
