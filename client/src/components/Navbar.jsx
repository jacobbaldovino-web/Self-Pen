import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { PenTool, LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

export default function Navbar() {
  const { config, user, logout } = useApp();
  const navigate = useNavigate();

  const handleLogout = async () => {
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
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Admin
            </NavLink>
          )}
        </nav>
      </div>

      <div className="navbar-right">
        {user ? (
          <>
            <span className="avatar-pill" title={`Signed in as ${user.username}`}>
              <span className="avatar-circle">{user.username.slice(0, 2)}</span>
              <span>{user.username}</span>
            </span>
            <button
              type="button"
              className="btn btn-sm btn-icon"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              id="btn-logout"
            >
              <LogOut size={14} />
            </button>
          </>
        ) : (
          <Link to="/auth" className="btn btn-sm btn-soft" id="btn-signin-nav">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
