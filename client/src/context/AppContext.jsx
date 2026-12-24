import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../utils/api.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [loading, setLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [config, setConfig] = useState(null);
  const [themes, setThemes] = useState([]);
  const [user, setUser] = useState(null);
  const [toast, setToast] = useState('');

  const showToast = useCallback((message) => {
    setToast(message);
    window.clearTimeout(window.__selfpenToastTimer);
    window.__selfpenToastTimer = window.setTimeout(() => setToast(''), 2600);
  }, []);

  const refreshConfig = useCallback(async () => {
    try {
      const data = await apiFetch('/api/config');
      setSetupRequired(Boolean(data.setup_required));
      setConfig(data.config);
      setThemes(data.themes || []);
      setUser(data.user || null);
    } catch (err) {
      console.error('Failed to load config:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshConfig();
  }, [refreshConfig]);

  // Apply theme (personal override when signed in, otherwise site default), accent, title, favicon
  useEffect(() => {
    if (!config) return;
    const root = document.documentElement;
    const userTheme = user?.preferences?.theme_override || '';
    const activeTheme = userTheme || config.theme_preset || 'sage-linen';
    root.setAttribute('data-theme', activeTheme);
    if (!userTheme && config.custom_accent) {
      root.style.setProperty('--custom-accent', config.custom_accent);
    } else {
      root.style.removeProperty('--custom-accent');
    }
    document.title = config.site_name || 'Self-Pen';

    if (config.favicon_url) {
      let link = document.querySelector("link[rel='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = config.favicon_url;
    }
  }, [config, user?.preferences?.theme_override]);

  const updatePreferences = useCallback(async (patch) => {
    if (!user) return null;
    // Optimistically apply locally
    setUser((prev) =>
      prev
        ? {
            ...prev,
            preferences: { ...(prev.preferences || {}), ...patch },
          }
        : prev
    );
    try {
      const data = await apiFetch('/api/auth/preferences', {
        method: 'PUT',
        body: patch,
      });
      setUser((prev) => (prev ? { ...prev, preferences: data.preferences } : prev));
      return data.preferences;
    } catch (err) {
      showToast(err.message);
      return null;
    }
  }, [user, showToast]);

  const logout = useCallback(async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    showToast('Signed out');
  }, [showToast]);

  const value = {
    loading,
    setupRequired,
    setSetupRequired,
    config,
    setConfig,
    themes,
    user,
    setUser,
    updatePreferences,
    refreshConfig,
    logout,
    showToast,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      {toast && <div className="toast" role="status">{toast}</div>}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
