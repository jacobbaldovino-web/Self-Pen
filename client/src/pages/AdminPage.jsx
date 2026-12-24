import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  KeyRound,
  Palette,
  Code2,
  Sparkles,
  FileText,
  Check,
  Copy,
  Trash2,
  Plus,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../utils/api.js';
import ConfirmModal from '../components/ConfirmModal.jsx';
import InfoTooltip from '../components/InfoTooltip.jsx';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'access', label: 'Access & Invites', icon: KeyRound },
  { id: 'branding', label: 'Branding & Theme', icon: Palette },
  { id: 'editor', label: 'Editor Defaults', icon: Code2 },
  { id: 'ai', label: 'AI Helper', icon: Sparkles },
  { id: 'content', label: 'Content & Links', icon: FileText },
];

export default function AdminPage() {
  const { user, themes, setConfig, showToast } = useApp();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [usersList, setUsersList] = useState([]);
  const [invites, setInvites] = useState([]);
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);

  // Create user form
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('user');

  // Delete user confirmation
  const [deleteUserTarget, setDeleteUserTarget] = useState(null);
  const [deleteUserBusy, setDeleteUserBusy] = useState(false);

  // Create invite form
  const [inviteLabel, setInviteLabel] = useState('');
  const [inviteMaxUses, setInviteMaxUses] = useState(5);
  const [inviteDays, setInviteDays] = useState(30);
  const [copiedCode, setCopiedCode] = useState('');

  // Footer link draft
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  const loadAll = async () => {
    try {
      const [statsData, usersData, invitesData, settingsData] = await Promise.all([
        apiFetch('/api/admin/stats'),
        apiFetch('/api/admin/users'),
        apiFetch('/api/admin/invites'),
        apiFetch('/api/admin/settings'),
      ]);
      setStats(statsData);
      setUsersList(usersData.users || []);
      setInvites(invitesData.invites || []);
      setSettings(settingsData.settings);
    } catch (err) {
      showToast(err.message);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (user?.role !== 'admin') {
    return (
      <div className="center-page">
        <div className="card center-card" style={{ textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>Admin access required</h2>
          <p style={{ color: 'var(--ink-muted)' }}>Please sign in with an administrator account.</p>
        </div>
      </div>
    );
  }

  const updateField = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    if (key === 'theme_preset') {
      document.documentElement.setAttribute('data-theme', value);
    }
    if (key === 'custom_accent') {
      if (/^#[0-9a-fA-F]{6}$/.test(value)) {
        document.documentElement.style.setProperty('--custom-accent', value);
      } else {
        document.documentElement.style.removeProperty('--custom-accent');
      }
    }
  };

  const handleSaveSettings = async (patch = settings) => {
    setSaving(true);
    try {
      const data = await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: patch,
      });
      setSettings(data.settings);
      setConfig(data.public_config);
      showToast('Settings saved');
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUploadAsset = async (kind, file) => {
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      const data = await apiFetch(`/api/admin/upload/${kind}`, {
        method: 'POST',
        body: formData,
      });
      setSettings(data.settings);
      setConfig(data.public_config);
      showToast(`Uploaded ${kind}`);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch('/api/admin/users', {
        method: 'POST',
        body: {
          username: newUsername,
          email: newEmail,
          password: newPassword,
          role: newRole,
        },
      });
      setUsersList((prev) => [data.user, ...prev]);
      setNewUsername('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('user');
      showToast(`Created user ${data.user.username}`);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handlePatchUser = async (id, patch) => {
    try {
      const data = await apiFetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        body: patch,
      });
      setUsersList((prev) => prev.map((u) => (u.id === id ? { ...u, ...data.user } : u)));
      showToast('User updated');
    } catch (err) {
      showToast(err.message);
    }
  };

  const confirmDeleteUser = async () => {
    if (!deleteUserTarget) return;
    setDeleteUserBusy(true);
    try {
      await apiFetch(`/api/admin/users/${deleteUserTarget.id}`, { method: 'DELETE' });
      setUsersList((prev) => prev.filter((u) => u.id !== deleteUserTarget.id));
      setDeleteUserTarget(null);
      showToast('User deleted');
    } catch (err) {
      showToast(err.message);
    } finally {
      setDeleteUserBusy(false);
    }
  };

  const handleCreateInvite = async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch('/api/admin/invites', {
        method: 'POST',
        body: {
          label: inviteLabel,
          max_uses: Number(inviteMaxUses),
          expires_in_days: Number(inviteDays) || null,
        },
      });
      setInvites((prev) => [data.invite, ...prev]);
      setInviteLabel('');
      showToast('Invite created');
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteInvite = async (id) => {
    try {
      await apiFetch(`/api/admin/invites/${id}`, { method: 'DELETE' });
      setInvites((prev) => prev.filter((i) => i.id !== id));
      showToast('Invite revoked');
    } catch (err) {
      showToast(err.message);
    }
  };

  const copyInviteLink = async (code) => {
    const url = `${window.location.origin}/auth?invite=${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(''), 1800);
      showToast('Invite link copied');
    } catch {
      // Ignore
    }
  };

  const addFooterLink = () => {
    if (!linkLabel.trim() || !linkUrl.trim()) return;
    const next = [...(settings.footer_links || []), { label: linkLabel.trim(), url: linkUrl.trim() }];
    updateField('footer_links', next);
    setLinkLabel('');
    setLinkUrl('');
  };

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar" aria-label="Admin sections">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`admin-tab-btn ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
            id={`admin-tab-${id}`}
          >
            <Icon size={16} />
            <span>{label}</span>
          </button>
        ))}
      </aside>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
        {!settings ? (
          <p style={{ color: 'var(--ink-muted)' }}>Loading admin settings...</p>
        ) : (
          <>
            {tab === 'overview' && (
              <>
                <div className="page-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h1>Admin Dashboard</h1>
                    <p>Configure accounts, branding, muted pastel themes, and defaults.</p>
                  </div>
                </div>
                <div className="stats-row">
                  <div className="stat-card">
                    <div className="stat-label">Users</div>
                    <div className="stat-value">{stats?.users.total ?? '—'}</div>
                    <div className="field-hint">{stats?.users.active ?? 0} active</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Saved Pens</div>
                    <div className="stat-value">{stats?.pens.total ?? '—'}</div>
                    <div className="field-hint">
                      {stats?.pens.public ?? 0} public · {stats?.pens.private ?? 0} private
                    </div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Active Invites</div>
                    <div className="stat-value">{stats?.invites.active ?? '—'}</div>
                    <div className="field-hint">Registration: {settings.registration_mode}</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">AI Helper</div>
                    <div className="stat-value" style={{ fontSize: 22 }}>
                      {settings.ai_enabled ? 'Enabled' : 'Off'}
                    </div>
                    <div className="field-hint">
                      {settings.ai_enabled ? settings.ai_model || 'No model set' : 'Offline hints active'}
                    </div>
                  </div>
                </div>
              </>
            )}

            {tab === 'users' && (
              <>
                <div className="page-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h1>Users</h1>
                    <p>Create accounts, toggle admin privileges, or reset passwords.</p>
                  </div>
                </div>

                <form className="card" onSubmit={handleCreateUser} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <strong style={{ fontSize: 14 }}>Create New User</strong>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                    <input className="input" required placeholder="Username" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} />
                    <input className="input" required type="email" placeholder="Email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
                    <input className="input" required type="password" minLength={8} placeholder="Password (8+)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                    <select className="select" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div>
                    <button type="submit" className="btn btn-primary btn-sm">
                      <Plus size={14} /> Add User
                    </button>
                  </div>
                </form>

                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>User</th>
                          <th>Role</th>
                          <th>Status</th>
                          <th>Pens</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {usersList.map((u) => (
                          <tr key={u.id}>
                            <td>
                              <div style={{ fontWeight: 600 }}>{u.username}</div>
                              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{u.email}</div>
                            </td>
                            <td>
                              <span className={`badge ${u.role === 'admin' ? 'badge-accent' : ''}`}>
                                {u.role}
                              </span>
                            </td>
                            <td>
                              <span className={`badge ${u.is_active ? 'badge-ok' : 'badge-error'}`}>
                                {u.is_active ? 'active' : 'disabled'}
                              </span>
                            </td>
                            <td>{u.pen_count ?? 0}</td>
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() =>
                                    handlePatchUser(u.id, { role: u.role === 'admin' ? 'user' : 'admin' })
                                  }
                                >
                                  {u.role === 'admin' ? 'Make User' : 'Make Admin'}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => handlePatchUser(u.id, { is_active: !u.is_active })}
                                >
                                  {u.is_active ? 'Disable' : 'Enable'}
                                </button>
                                {u.id !== user.id && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-danger"
                                    onClick={() => setDeleteUserTarget({ id: u.id, username: u.username })}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {tab === 'access' && (
              <>
                <div className="page-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h1>Access & Invites</h1>
                    <p>Control how new users sign up and whether guests can use the sandbox.</p>
                  </div>
                  <button type="button" className="btn btn-primary" disabled={saving} onClick={() => handleSaveSettings()}>
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>

                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="field">
                    <label htmlFor="admin-reg-mode" className="label-with-tip">
                      Registration Mode
                      <InfoTooltip text="Open lets anyone create an account. Invite Only requires a valid invite code from the table below. Admin Only disables self-signup completely." />
                    </label>
                    <select
                      id="admin-reg-mode"
                      className="select"
                      value={settings.registration_mode}
                      onChange={(e) => updateField('registration_mode', e.target.value)}
                    >
                      <option value="open">Open Signup — anyone can register</option>
                      <option value="invite">Invite Only — valid invite code required</option>
                      <option value="admin_only">Admin Only — only admins create accounts</option>
                    </select>
                  </div>

                  <label className="toggle-row" style={{ cursor: 'pointer' }}>
                    <div>
                      <div className="label-with-tip" style={{ fontWeight: 600 }}>
                        Allow Guest Sandbox
                        <InfoTooltip text="Lets signed-out visitors use the editor, run previews, and export code. Turning this off redirects visitors to the sign-in page." />
                      </div>
                      <div className="field-hint">Guests can edit, preview, and export pens without signing in.</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.allow_guests)}
                      onChange={(e) => updateField('allow_guests', e.target.checked)}
                      style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                    />
                  </label>

                  <label className="toggle-row" style={{ cursor: 'pointer' }}>
                    <div>
                      <div className="label-with-tip" style={{ fontWeight: 600 }}>
                        Allow Guests to Browse Explore
                        <InfoTooltip text="Controls whether signed-out visitors can see the public Explore gallery. Requires Guest Sandbox to be enabled." />
                      </div>
                      <div className="field-hint">Show public pens to signed-out visitors.</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.allow_guest_explore)}
                      onChange={(e) => updateField('allow_guest_explore', e.target.checked)}
                      style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                    />
                  </label>
                </div>

                <form className="card" onSubmit={handleCreateInvite} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <strong style={{ fontSize: 14 }}>Generate Invite Link</strong>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
                    <input className="input" placeholder="Label (e.g., Team)" value={inviteLabel} onChange={(e) => setInviteLabel(e.target.value)} />
                    <input className="input" type="number" min={1} max={500} value={inviteMaxUses} onChange={(e) => setInviteMaxUses(e.target.value)} placeholder="Max uses" />
                    <input className="input" type="number" min={1} max={365} value={inviteDays} onChange={(e) => setInviteDays(e.target.value)} placeholder="Expires (days)" />
                  </div>
                  <div>
                    <button type="submit" className="btn btn-soft btn-sm">
                      <Plus size={14} /> Create Invite
                    </button>
                  </div>
                </form>

                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Code</th>
                          <th>Label</th>
                          <th>Uses</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invites.length === 0 ? (
                          <tr>
                            <td colSpan={4} style={{ color: 'var(--ink-muted)' }}>No invite codes yet.</td>
                          </tr>
                        ) : (
                          invites.map((inv) => (
                            <tr key={inv.id}>
                              <td><code>{inv.code}</code></td>
                              <td>{inv.label || '—'}</td>
                              <td>{inv.uses_count} / {inv.max_uses}</td>
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ display: 'inline-flex', gap: 6 }}>
                                  <button type="button" className="btn btn-sm" onClick={() => copyInviteLink(inv.code)}>
                                    {copiedCode === inv.code ? <Check size={13} /> : <Copy size={13} />}
                                    Copy Link
                                  </button>
                                  <button type="button" className="btn btn-sm btn-danger" onClick={() => handleDeleteInvite(inv.id)}>
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {tab === 'branding' && (
              <>
                <div className="page-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h1>Branding & Theme</h1>
                    <p>Customize how your Self-Pen instance looks to everyone.</p>
                  </div>
                  <button type="button" className="btn btn-primary" disabled={saving} onClick={() => handleSaveSettings()}>
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>

                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="field">
                    <label htmlFor="admin-site-name">Site Title</label>
                    <input
                      id="admin-site-name"
                      className="input"
                      value={settings.site_name}
                      onChange={(e) => updateField('site_name', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="admin-site-tagline">Tagline</label>
                    <input
                      id="admin-site-tagline"
                      className="input"
                      value={settings.site_tagline}
                      onChange={(e) => updateField('site_tagline', e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                    <div className="field">
                      <label>Site Logo</label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          className="input"
                          placeholder="/uploads/logo.png or https://..."
                          value={settings.logo_url}
                          onChange={(e) => updateField('logo_url', e.target.value)}
                        />
                        <label className="btn btn-sm" style={{ cursor: 'pointer', flexShrink: 0, height: 36 }}>
                          <Upload size={13} />
                          <input
                            type="file"
                            accept=".png,.jpg,.jpeg,.webp,.svg"
                            style={{ display: 'none' }}
                            onChange={(e) => handleUploadAsset('logo', e.target.files?.[0])}
                          />
                        </label>
                      </div>
                    </div>
                    <div className="field">
                      <label>Favicon</label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          className="input"
                          placeholder="/uploads/favicon.png or https://..."
                          value={settings.favicon_url}
                          onChange={(e) => updateField('favicon_url', e.target.value)}
                        />
                        <label className="btn btn-sm" style={{ cursor: 'pointer', flexShrink: 0, height: 36 }}>
                          <Upload size={13} />
                          <input
                            type="file"
                            accept=".png,.ico,.svg,.webp"
                            style={{ display: 'none' }}
                            onChange={(e) => handleUploadAsset('favicon', e.target.files?.[0])}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <strong style={{ fontSize: 14 }}>Muted Pastel Theme</strong>
                  <div className="theme-grid">
                    {themes.map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        className={`theme-swatch-card ${settings.theme_preset === theme.id ? 'selected' : ''}`}
                        onClick={() => updateField('theme_preset', theme.id)}
                      >
                        <span
                          className="theme-swatch-circle"
                          style={{
                            background: `linear-gradient(135deg, ${theme.accent} 50%, ${theme.wash} 50%)`,
                          }}
                        />
                        <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                          {settings.theme_preset === theme.id && <Check size={11} style={{ marginRight: 3 }} />}
                          {theme.name}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="field" style={{ maxWidth: 260 }}>
                    <label htmlFor="admin-custom-accent" className="label-with-tip">
                      Custom Accent Override (optional)
                      <InfoTooltip text="Sets a custom hex color for buttons, active states, and highlights on top of the selected pastel preset." />
                    </label>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <input
                        type="color"
                        value={settings.custom_accent || '#6F8F83'}
                        onChange={(e) => updateField('custom_accent', e.target.value)}
                        style={{ width: 40, height: 34, border: '1px solid var(--border)', borderRadius: 6, padding: 2, cursor: 'pointer' }}
                      />
                      <input
                        id="admin-custom-accent"
                        className="input"
                        placeholder="#6F8F83"
                        value={settings.custom_accent}
                        onChange={(e) => updateField('custom_accent', e.target.value)}
                      />
                      {settings.custom_accent && (
                        <button type="button" className="btn btn-sm" onClick={() => updateField('custom_accent', '')}>
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}

            {tab === 'editor' && (
              <>
                <div className="page-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h1>Editor Defaults</h1>
                    <p>Configure default layout, auto-run, and starter code for new pens.</p>
                  </div>
                  <button type="button" className="btn btn-primary" disabled={saving} onClick={() => handleSaveSettings()}>
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>

                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
                    <div className="field">
                      <label htmlFor="admin-default-layout" className="label-with-tip">
                        Default Layout
                        <InfoTooltip text="Site-wide starting layout for guests and users who leave their personal layout set to 'Use site default'." />
                      </label>
                      <select
                        id="admin-default-layout"
                        className="select"
                        value={settings.default_layout}
                        onChange={(e) => updateField('default_layout', e.target.value)}
                      >
                        <option value="left">Editors Left / Preview Right</option>
                        <option value="right">Preview Left / Editors Right</option>
                        <option value="top">Top Row Code (CodePen style)</option>
                        <option value="quad">4 Quadrants (JSFiddle style)</option>
                        <option value="tabs">Tabbed Editors</option>
                      </select>
                    </div>
                    <label className="toggle-row" style={{ borderBottom: 'none', cursor: 'pointer', alignSelf: 'end' }}>
                      <span className="label-with-tip" style={{ fontWeight: 600 }}>
                        Auto-run preview by default
                        <InfoTooltip text="Determines whether new pens re-run automatically as users type before they override it locally or in Settings." />
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(settings.auto_run)}
                        onChange={(e) => updateField('auto_run', e.target.checked)}
                        style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                      />
                    </label>
                  </div>

                  <div className="field">
                    <label className="label-with-tip">
                      Starter HTML
                      <InfoTooltip text="Default HTML shown in new pens and available as 'Site Default' inside the editor Templates picker." />
                    </label>
                    <textarea className="textarea textarea-code" value={settings.starter_html} onChange={(e) => updateField('starter_html', e.target.value)} />
                  </div>
                  <div className="field">
                    <label>Starter CSS</label>
                    <textarea className="textarea textarea-code" value={settings.starter_css} onChange={(e) => updateField('starter_css', e.target.value)} />
                  </div>
                  <div className="field">
                    <label>Starter JS</label>
                    <textarea className="textarea textarea-code" value={settings.starter_js} onChange={(e) => updateField('starter_js', e.target.value)} />
                  </div>
                </div>
              </>
            )}

            {tab === 'ai' && (
              <>
                <div className="page-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h1>AI Syntax Helper</h1>
                    <p>
                      Offline CodeMirror syntax hints are always active. Optionally connect any OpenAI-compatible model
                      (like local <strong>Ollama</strong>, LM Studio, OpenAI, or Gemini) for short syntax hints.
                    </p>
                  </div>
                  <button type="button" className="btn btn-primary" disabled={saving} onClick={() => handleSaveSettings()}>
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>

                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <label className="toggle-row" style={{ cursor: 'pointer' }}>
                    <div>
                      <div className="label-with-tip" style={{ fontWeight: 600 }}>
                        Enable AI Syntax Helper
                        <InfoTooltip text="Turns on the optional AI-powered hint endpoint. Built-in offline CodeMirror hints remain active even when this is off." />
                      </div>
                      <div className="field-hint">Adds a subtle "Hint" button in the editor and next to console errors.</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.ai_enabled)}
                      onChange={(e) => updateField('ai_enabled', e.target.checked)}
                      style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                    />
                  </label>

                  <label className="toggle-row" style={{ cursor: 'pointer' }}>
                    <div>
                      <div className="label-with-tip" style={{ fontWeight: 600 }}>
                        Allow Guests to Request Hints
                        <InfoTooltip text="Leave off to protect your API quota or local GPU by restricting AI hints to signed-in accounts only." />
                      </div>
                      <div className="field-hint">When off, only signed-in users can call your configured AI endpoint.</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.ai_allow_guests)}
                      onChange={(e) => updateField('ai_allow_guests', e.target.checked)}
                      style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                    />
                  </label>

                  <div className="field">
                    <label htmlFor="ai-base-url" className="label-with-tip">
                      OpenAI-Compatible Base URL
                      <InfoTooltip text="Any endpoint implementing /chat/completions. Works with local Ollama, LM Studio, OpenAI, or compatible gateways." />
                    </label>
                    <input
                      id="ai-base-url"
                      className="input"
                      placeholder="http://localhost:11434/v1"
                      value={settings.ai_base_url || ''}
                      onChange={(e) => updateField('ai_base_url', e.target.value)}
                    />
                    <span className="field-hint">
                      Examples: <code>http://localhost:11434/v1</code> (Ollama), <code>http://localhost:1234/v1</code> (LM Studio), <code>https://api.openai.com/v1</code>.
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
                    <div className="field">
                      <label htmlFor="ai-model" className="label-with-tip">
                        Model Name
                        <InfoTooltip text="Exact model identifier expected by your endpoint, such as llama3.2 or gpt-4o-mini." />
                      </label>
                      <input
                        id="ai-model"
                        className="input"
                        placeholder="llama3.2"
                        value={settings.ai_model || ''}
                        onChange={(e) => updateField('ai_model', e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="ai-rate-limit" className="label-with-tip">
                        Rate Limit (hints / min)
                        <InfoTooltip text="Maximum number of AI hint requests allowed per user/IP per minute to prevent accidental spam." />
                      </label>
                      <input
                        id="ai-rate-limit"
                        type="number"
                        min={1}
                        max={60}
                        className="input"
                        value={settings.ai_rate_limit_per_min ?? 10}
                        onChange={(e) => updateField('ai_rate_limit_per_min', Number(e.target.value))}
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="ai-api-key" className="label-with-tip">
                      API Key
                      <InfoTooltip text="Stored encrypted/server-side only and never sent to the browser. Optional for local servers like Ollama." />
                      {settings.ai_api_key_set && <span className="badge badge-ok" style={{ marginLeft: 4 }}>Saved on server</span>}
                    </label>
                    <input
                      id="ai-api-key"
                      type="password"
                      className="input"
                      placeholder={settings.ai_api_key_set ? 'Leave blank to keep existing key' : 'Optional (not needed for local Ollama)'}
                      value={settings.ai_api_key || ''}
                      onChange={(e) => updateField('ai_api_key', e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}

            {tab === 'content' && (
              <>
                <div className="page-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h1>Content & Links</h1>
                    <p>Add a welcome banner, login message, and custom footer links.</p>
                  </div>
                  <button type="button" className="btn btn-primary" disabled={saving} onClick={() => handleSaveSettings()}>
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>

                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="field">
                    <label htmlFor="admin-welcome">Welcome Banner (optional)</label>
                    <input
                      id="admin-welcome"
                      className="input"
                      placeholder="Shown gently above the editor for new pens"
                      value={settings.welcome_message}
                      onChange={(e) => updateField('welcome_message', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="admin-login-msg">Login Page Message</label>
                    <textarea
                      id="admin-login-msg"
                      className="textarea"
                      value={settings.login_message}
                      onChange={(e) => updateField('login_message', e.target.value)}
                    />
                  </div>
                </div>

                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <strong style={{ fontSize: 14 }}>Footer Links</strong>
                  {(settings.footer_links || []).map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <span>
                        <strong>{item.label}</strong> — <span style={{ color: 'var(--ink-muted)' }}>{item.url}</span>
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() =>
                          updateField(
                            'footer_links',
                            settings.footer_links.filter((_, i) => i !== idx)
                          )
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <input className="input" style={{ flex: 1, minWidth: 140 }} placeholder="Label" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} />
                    <input className="input" style={{ flex: 2, minWidth: 200 }} placeholder="https://example.com" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} />
                    <button type="button" className="btn btn-soft" onClick={addFooterLink}>
                      <Plus size={14} /> Add
                    </button>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </section>

      {deleteUserTarget && (
        <ConfirmModal
          title="Delete user?"
          message={`Permanently delete "${deleteUserTarget.username}" and all of their saved pens?`}
          confirmLabel="Delete user"
          danger
          busy={deleteUserBusy}
          onConfirm={confirmDeleteUser}
          onCancel={() => setDeleteUserTarget(null)}
        />
      )}
    </div>
  );
}
