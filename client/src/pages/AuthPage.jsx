import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../utils/api.js';

export default function AuthPage() {
  const { config, setUser, showToast } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialInvite = searchParams.get('invite') || '';

  const [mode, setMode] = useState(initialInvite ? 'register' : 'login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState(initialInvite);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const regMode = config?.registration_mode || 'invite';
  const canRegister = regMode !== 'admin_only';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        const data = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: { identifier, password },
        });
        setUser(data.user);
        showToast(`Welcome back, ${data.user.username}`);
        navigate('/');
      } else {
        const data = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: { username, email, password, invite_code: inviteCode },
        });
        setUser(data.user);
        showToast('Account created!');
        navigate('/');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="center-page">
      <div className="card center-card">
        <h1 style={{ margin: '0 0 6px', fontSize: 22, letterSpacing: '-0.02em' }}>
          {mode === 'login' ? 'Sign in' : 'Create account'}
        </h1>
        {config?.login_message && (
          <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--ink-muted)' }}>
            {config.login_message}
          </p>
        )}

        {canRegister && (
          <div className="segmented" style={{ width: '100%', marginBottom: 16 }}>
            <button
              type="button"
              style={{ flex: 1, justifyContent: 'center' }}
              className={mode === 'login' ? 'active' : ''}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign in
            </button>
            <button
              type="button"
              style={{ flex: 1, justifyContent: 'center' }}
              className={mode === 'register' ? 'active' : ''}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Create account
            </button>
          </div>
        )}

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'login' ? (
            <div className="field">
              <label htmlFor="auth-identifier">Username or Email</label>
              <input
                id="auth-identifier"
                className="input"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>
          ) : (
            <>
              <div className="field">
                <label htmlFor="auth-username">Username</label>
                <input
                  id="auth-username"
                  className="input"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g., alex_m"
                />
              </div>
              <div className="field">
                <label htmlFor="auth-email">Email</label>
                <input
                  id="auth-email"
                  type="email"
                  className="input"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {regMode === 'invite' && (
                <div className="field">
                  <label htmlFor="auth-invite">Invite Code</label>
                  <input
                    id="auth-invite"
                    className="input"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="sp_..."
                  />
                </div>
              )}
            </>
          )}

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              className="input"
              required
              minLength={mode === 'register' ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={busy} style={{ marginTop: 4 }} id="btn-auth-submit">
            {busy ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        {!canRegister && (
          <p className="field-hint" style={{ marginTop: 14, textAlign: 'center' }}>
            Account creation is managed by the administrator.
          </p>
        )}
      </div>
    </div>
  );
}
