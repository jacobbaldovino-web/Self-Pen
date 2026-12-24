import React, { useState } from 'react';
import { User, Code2, Palette, Check } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../utils/api.js';
import InfoTooltip from '../components/InfoTooltip.jsx';

const TABS = [
  { id: 'account', label: 'Account', icon: User },
  { id: 'editor', label: 'Editor', icon: Code2 },
  { id: 'appearance', label: 'Appearance', icon: Palette },
];

export default function SettingsPage() {
  const { user, setUser, config, themes, updatePreferences, showToast } = useApp();
  const [tab, setTab] = useState('account');

  // Account profile state
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [profileBusy, setProfileBusy] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const prefs = user?.preferences || {};

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileBusy(true);
    try {
      const data = await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: { username: username.trim(), email: email.trim() },
      });
      setUser(data.user);
      showToast('Account updated');
    } catch (err) {
      showToast(err.message);
    } finally {
      setProfileBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match');
      return;
    }
    setPwBusy(true);
    try {
      await apiFetch('/api/auth/password', {
        method: 'PATCH',
        body: {
          current_password: currentPassword,
          new_password: newPassword,
        },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated');
    } catch (err) {
      showToast(err.message);
    } finally {
      setPwBusy(false);
    }
  };

  const handlePref = async (patch) => {
    const saved = await updatePreferences(patch);
    if (saved) {
      showToast('Synced to account');
    }
  };

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar" aria-label="Settings sections">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`admin-tab-btn ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
            id={`settings-tab-${id}`}
          >
            <Icon size={16} />
            <span>{label}</span>
          </button>
        ))}
      </aside>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
        {tab === 'account' && (
          <>
            <div className="page-header" style={{ marginBottom: 0 }}>
              <div>
                <h1>Account Settings</h1>
                <p>Manage your profile and password. Preferences sync across all your devices.</p>
              </div>
              <span className="badge badge-accent">{user?.role}</span>
            </div>

            <form className="card" onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <strong style={{ fontSize: 14 }}>Profile</strong>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                <div className="field">
                  <label htmlFor="settings-username">Username</label>
                  <input
                    id="settings-username"
                    className="input"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="settings-email">Email</label>
                  <input
                    id="settings-email"
                    type="email"
                    className="input"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <button type="submit" className="btn btn-primary btn-sm" disabled={profileBusy}>
                  {profileBusy ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>

            <form className="card" onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <strong style={{ fontSize: 14 }}>Change Password</strong>
              <div className="field" style={{ maxWidth: 340 }}>
                <label htmlFor="settings-current-pw">Current password</label>
                <input
                  id="settings-current-pw"
                  type="password"
                  className="input"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                <div className="field">
                  <label htmlFor="settings-new-pw">New password (min 8 chars)</label>
                  <input
                    id="settings-new-pw"
                    type="password"
                    className="input"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="settings-confirm-pw">Confirm new password</label>
                  <input
                    id="settings-confirm-pw"
                    type="password"
                    className="input"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <button type="submit" className="btn btn-soft btn-sm" disabled={pwBusy}>
                  {pwBusy ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </>
        )}

        {tab === 'editor' && (
          <>
            <div className="page-header" style={{ marginBottom: 0 }}>
              <div>
                <h1>Editor Preferences</h1>
                <p>Synced to your account automatically across browsers and devices.</p>
              </div>
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, paddingBottom: 8 }}>
                <div className="field">
                  <label htmlFor="settings-default-layout" className="label-with-tip">
                    Default Layout
                    <InfoTooltip text="Choose your preferred pane arrangement for new pens. Select 'Use site default' to automatically inherit whatever layout the admin configures." />
                  </label>
                  <select
                    id="settings-default-layout"
                    className="select"
                    value={prefs.layout || ''}
                    onChange={(e) => handlePref({ layout: e.target.value || null })}
                  >
                    <option value="">Use site default ({config?.default_layout || 'left'})</option>
                    <option value="left">Editors Left / Preview Right</option>
                    <option value="right">Preview Left / Editors Right</option>
                    <option value="top">Top Row Code (CodePen style)</option>
                    <option value="quad">4 Quadrants (JSFiddle style)</option>
                    <option value="tabs">Tabbed Editors</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="settings-tab-size" className="label-with-tip">
                    Tab Size
                    <InfoTooltip text="Number of spaces inserted when pressing Tab and used for automatic indentation across HTML, CSS, and JavaScript panes." />
                  </label>
                  <select
                    id="settings-tab-size"
                    className="select"
                    value={prefs.tab_size || 2}
                    onChange={(e) => handlePref({ tab_size: Number(e.target.value) })}
                  >
                    <option value={2}>2 spaces</option>
                    <option value={4}>4 spaces</option>
                  </select>
                </div>
              </div>

              <div className="toggle-row">
                <div>
                  <div className="label-with-tip" style={{ fontWeight: 600 }}>
                    Font size
                    <InfoTooltip text="Adjusts the monospace text size inside the code editors only. UI chrome and previews stay unaffected." />
                  </div>
                  <div className="field-hint">Code editor font size (11px – 20px).</div>
                </div>
                <div className="stepper-control">
                  <button
                    type="button"
                    onClick={() => handlePref({ font_size: (prefs.font_size || 13) - 1 })}
                    disabled={(prefs.font_size || 13) <= 11}
                    aria-label="Decrease font size"
                  >
                    &minus;
                  </button>
                  <span>{prefs.font_size || 13}px</span>
                  <button
                    type="button"
                    onClick={() => handlePref({ font_size: (prefs.font_size || 13) + 1 })}
                    disabled={(prefs.font_size || 13) >= 20}
                    aria-label="Increase font size"
                  >
                    +
                  </button>
                </div>
              </div>

              <label className="toggle-row" style={{ cursor: 'pointer' }}>
                <div>
                  <div className="label-with-tip" style={{ fontWeight: 600 }}>
                    Auto-run preview
                    <InfoTooltip text="When enabled, the live preview refreshes automatically shortly after you stop typing. Turn off to run manually with Ctrl/Cmd + Enter." />
                  </div>
                  <div className="field-hint">Automatically update preview while typing.</div>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.auto_run !== null && prefs.auto_run !== undefined ? Boolean(prefs.auto_run) : config?.auto_run !== false}
                  onChange={(e) => handlePref({ auto_run: e.target.checked })}
                  style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                />
              </label>

              <label className="toggle-row" style={{ cursor: 'pointer' }}>
                <div>
                  <div className="label-with-tip" style={{ fontWeight: 600 }}>
                    Auto semicolons (JS)
                    <InfoTooltip text="Automatically appends a missing semicolon when you press Enter at the end of a JavaScript statement." />
                  </div>
                  <div className="field-hint">Append missing semicolons when pressing Enter in JavaScript.</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(prefs.auto_semicolon)}
                  onChange={(e) => handlePref({ auto_semicolon: e.target.checked })}
                  style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                />
              </label>

              <label className="toggle-row" style={{ cursor: 'pointer' }}>
                <div>
                  <div className="label-with-tip" style={{ fontWeight: 600 }}>
                    Word wrap
                    <InfoTooltip text="Wraps long lines onto the next visual line so you don't have to scroll horizontally inside code panes." />
                  </div>
                  <div className="field-hint">Wrap long lines inside the code editors.</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(prefs.word_wrap)}
                  onChange={(e) => handlePref({ word_wrap: e.target.checked })}
                  style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                />
              </label>
            </div>
          </>
        )}

        {tab === 'appearance' && (
          <>
            <div className="page-header" style={{ marginBottom: 0 }}>
              <div>
                <h1>Appearance</h1>
                <p>Pick a personal muted pastel theme override for your account.</p>
              </div>
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="label-with-tip" style={{ fontWeight: 600, fontSize: 13.5 }}>
                Theme Override
                <InfoTooltip text="Overrides the instance's default muted-pastel palette for your account only. Choose 'Site Default' to follow admin branding updates." />
              </div>
              <div className="theme-grid">
                <button
                  type="button"
                  className={`theme-swatch-card ${!prefs.theme_override ? 'selected' : ''}`}
                  onClick={() => handlePref({ theme_override: '' })}
                >
                  <span
                    className="theme-swatch-circle"
                    style={{
                      background: 'linear-gradient(135deg, var(--surface-subtle) 50%, var(--border-strong) 50%)',
                    }}
                  />
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                    {!prefs.theme_override && <Check size={11} style={{ marginRight: 3 }} />}
                    Site Default
                  </span>
                </button>

                {themes.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    className={`theme-swatch-card ${prefs.theme_override === theme.id ? 'selected' : ''}`}
                    onClick={() => handlePref({ theme_override: theme.id })}
                  >
                    <span
                      className="theme-swatch-circle"
                      style={{
                        background: `linear-gradient(135deg, ${theme.accent} 50%, ${theme.wash} 50%)`,
                      }}
                    />
                    <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                      {prefs.theme_override === theme.id && <Check size={11} style={{ marginRight: 3 }} />}
                      {theme.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
