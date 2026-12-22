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

  // Apply theme, custom accent, title, and favicon whenever config updates
  useEffect(() => {
    if (!config) return;
    const root = document.documentElement;
    root.setAttribute('data-theme', config.theme_preset || 'sage-linen');
    if (config.custom_accent) {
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
  }, [config]);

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
