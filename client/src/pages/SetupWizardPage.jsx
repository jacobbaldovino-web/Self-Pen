import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PenTool, Check } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../utils/api.js';

export default function SetupWizardPage() {
  const { themes, setSetupRequired, setConfig, setUser, showToast } = useApp();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [username, setUsername] = useState('admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [siteName, setSiteName] = useState('Self-Pen');
  const [siteTagline, setSiteTagline] = useState('A calm, self-hosted playground for HTML, CSS, and JS.');
  const [themePreset, setThemePreset] = useState('sage-linen');
  const [registrationMode, setRegistrationMode] = useState('invite');
  const [allowGuests, setAllowGuests] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const previewTheme = (id) => {
    setThemePreset(id);
    document.documentElement.setAttribute('data-theme', id);
  };

  const handleFinish = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await apiFetch('/api/setup/complete', {
        method: 'POST',
        body: {
          username,
          email,
          password,
          site_name: siteName,
          site_tagline: siteTagline,
          theme_preset: themePreset,
          registration_mode: registrationMode,
          allow_guests: allowGuests,
          allow_guest_explore: allowGuests,
        },
      });
      setConfig(data.config);
      setUser(data.user);
      setSetupRequired(false);
      showToast('Self-Pen is ready!');
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="center-page">
      <div className="card" style={{ width: 'min(100%, 560px)', padding: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <span className="brand-mark" style={{ width: 36, height: 36 }}>
            <PenTool size={18} />
          </span>
          <div>
            <h1 style={{ margin: 0, fontSize: 20, letterSpacing: '-0.02em' }}>Welcome to Self-Pen</h1>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
              Step {step} of 3 — Quick first-run setup
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, marginBottom: 20 }}>
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 999,
                background: n <= step ? 'var(--accent)' : 'var(--border)',
                transition: 'background 180ms ease',
              }}
            />
          ))}
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleFinish} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {step === 1 && (
            <>
              <h2 style={{ margin: '0 0 2px', fontSize: 16 }}>Create Admin Account</h2>
              <div className="field">
                <label htmlFor="setup-username">Username</label>
                <input
                  id="setup-username"
                  className="input"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="setup-email">Email</label>
                <input
                  id="setup-email"
                  type="email"
                  className="input"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                />
              </div>
              <div className="field">
                <label htmlFor="setup-password">Password (min 8 characters)</label>
                <input
                  id="setup-password"
                  type="password"
                  className="input"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  id="btn-setup-next-1"
                  onClick={() => {
                    if (!username.trim() || !email.trim() || password.length < 8) {
                      setError('Please enter a valid username, email, and 8+ character password.');
                      return;
                    }
                    setError('');
                    setStep(2);
                  }}
                >
                  Next: Branding & Theme
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h2 style={{ margin: '0 0 2px', fontSize: 16 }}>Name & Pastel Theme</h2>
              <div className="field">
                <label htmlFor="setup-sitename">Site Title</label>
                <input
                  id="setup-sitename"
                  className="input"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="setup-tagline">Tagline</label>
                <input
                  id="setup-tagline"
                  className="input"
                  value={siteTagline}
                  onChange={(e) => setSiteTagline(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Choose a Muted Pastel Theme</label>
                <div className="theme-grid">
                  {themes.map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      className={`theme-swatch-card ${themePreset === theme.id ? 'selected' : ''}`}
                      onClick={() => previewTheme(theme.id)}
                    >
                      <span
                        className="theme-swatch-circle"
                        style={{
                          background: `linear-gradient(135deg, ${theme.accent} 50%, ${theme.wash} 50%)`,
                        }}
                      />
                      <span style={{ fontSize: 12, fontWeight: 600 }}>
                        {themePreset === theme.id && <Check size={11} style={{ marginRight: 3 }} />}
                        {theme.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                <button type="button" className="btn" onClick={() => setStep(1)}>
                  Back
                </button>
                <button type="button" className="btn btn-primary" id="btn-setup-next-2" onClick={() => setStep(3)}>
                  Next: Access Rules
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h2 style={{ margin: '0 0 2px', fontSize: 16 }}>Access & Guest Mode</h2>
              <div className="field">
                <label htmlFor="setup-regmode">Registration Mode</label>
                <select
                  id="setup-regmode"
                  className="select"
                  value={registrationMode}
                  onChange={(e) => setRegistrationMode(e.target.value)}
                >
                  <option value="invite">Invite Only (Recommended)</option>
                  <option value="open">Open Signup</option>
                  <option value="admin_only">Admin Creates All Accounts</option>
                </select>
              </div>

              <label className="toggle-row" style={{ cursor: 'pointer' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>Allow guests to try the editor</div>
                  <div className="field-hint">Visitors can write, preview, and export pens without signing in.</div>
                </div>
                <input
                  type="checkbox"
                  checked={allowGuests}
                  onChange={(e) => setAllowGuests(e.target.checked)}
                  style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                />
              </label>

              <p className="field-hint" style={{ margin: 0 }}>
                You can change all of these settings anytime—and optionally enable the AI syntax helper—in the Admin Dashboard.
              </p>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                <button type="button" className="btn" onClick={() => setStep(2)}>
                  Back
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy} id="btn-setup-finish">
                  {busy ? 'Finishing...' : 'Finish Setup'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
