import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { PenTool, LogOut, Settings, Shield, ChevronDown } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

export default function Navbar() {
  const { config, user, logout } = useApp();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="navbar-left">
        <Link to="/" className="brand-link" id="brand-link">
          <span className="brand-mark">
            {config?.logo_url ? (
              <img src={config.logo_url} alt={config.site_name || 'Self-Pen'} />
            ) : (
              <PenTool size={16} strokeWidth={2.2} />
            )}
          </span>
          <span>{config?.site_name || 'Self-Pen'}</span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            New Pen
          </NavLink>
          {(user || (config?.allow_guests && config?.allow_guest_explore)) && (
            <NavLink to="/explore" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Explore
            </NavLink>
          )}
          {user && (
            <NavLink to="/my-pens" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              My Pens
            </NavLink>
          )}
        </nav>
      </div>

      <div className="navbar-right">
        {user ? (
          <div className="dropdown" ref={menuRef}>
            <button
              type="button"
              className={`avatar-pill ${menuOpen ? 'open' : ''}`}
              onClick={() => setMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              id="btn-user-menu"
              title={`Account (${user.username})`}
            >
              <span className="avatar-circle">{user.username.slice(0, 2)}</span>
              <span>{user.username}</span>
              <ChevronDown size={13} style={{ color: 'var(--ink-subtle)' }} />
            </button>

            {menuOpen && (
              <div className="dropdown-menu" style={{ minWidth: 210 }} role="menu">
                <div style={{ padding: '6px 10px 8px' }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{user.username}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {user.email}
                  </div>
                </div>

                <div className="dropdown-divider" />

                <button
                  type="button"
                  className="dropdown-item-btn"
                  id="menu-settings"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('/settings');
                  }}
                >
                  <Settings size={14} />
                  Settings
                </button>

                {user.role === 'admin' && (
                  <button
                    type="button"
                    className="dropdown-item-btn"
                    id="menu-admin"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/admin');
                    }}
                  >
                    <Shield size={14} />
                    Admin Dashboard
                  </button>
                )}

                <div className="dropdown-divider" />

                <button
                  type="button"
                  className="dropdown-item-btn"
                  style={{ color: 'var(--error)' }}
                  id="btn-logout"
                  onClick={handleLogout}
                >
                  <LogOut size={14} />
                  Sign out
                </button>
              </div>
            )}
          </div>
        ) : (
          <Link to="/auth" className="btn btn-sm btn-soft" id="btn-signin-nav">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
