import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useApp } from './context/AppContext.jsx';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import EditorPage from './pages/EditorPage.jsx';
import ExplorePage from './pages/ExplorePage.jsx';
import MyPensPage from './pages/MyPensPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import SetupWizardPage from './pages/SetupWizardPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import EmbedPage from './pages/EmbedPage.jsx';

export default function App() {
  const { loading, setupRequired, config, user } = useApp();
  const location = useLocation();

  if (loading) {
    return (
      <div className="center-page">
        <p style={{ color: 'var(--ink-muted)' }}>Loading Self-Pen...</p>
      </div>
    );
  }

  if (setupRequired) {
    return (
      <div className="app-shell">
        <Routes>
          <Route path="/setup" element={<SetupWizardPage />} />
          <Route path="*" element={<Navigate to="/setup" replace />} />
        </Routes>
      </div>
    );
  }

  const isEmbedRoute = location.pathname.startsWith('/embed/');
  if (isEmbedRoute) {
    return (
      <Routes>
        <Route path="/embed/:slug" element={<EmbedPage />} />
      </Routes>
    );
  }

  const isEditorRoute = location.pathname === '/' || location.pathname.startsWith('/p/');
  const guestBlocked = !user && config && !config.allow_guests && location.pathname !== '/auth';

  return (
    <div className={`app-shell ${isEditorRoute && !guestBlocked ? 'editor-mode' : ''}`}>
      <Navbar />
      {guestBlocked ? (
        <Navigate to="/auth" replace />
      ) : (
        <Routes>
          <Route path="/" element={<EditorPage />} />
          <Route path="/p/:slug" element={<EditorPage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/my-pens" element={user ? <MyPensPage /> : <Navigate to="/auth" replace />} />
          <Route path="/settings" element={user ? <SettingsPage /> : <Navigate to="/auth" replace />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/setup" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
      {!isEditorRoute && <Footer />}
    </div>
  );
}
