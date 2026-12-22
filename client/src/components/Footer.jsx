import React from 'react';
import { useApp } from '../context/AppContext.jsx';

export default function Footer() {
  const { config } = useApp();
  const links = config?.footer_links || [];

  return (
    <footer className="site-footer">
      <span>
        {config?.site_name || 'Self-Pen'}
        {config?.site_tagline ? ` — ${config.site_tagline}` : ''}
      </span>
      {links.length > 0 && (
        <div className="footer-links">
          {links.map((item, i) => (
            <a
              key={`${item.url}-${i}`}
              href={item.url}
              target={item.url.startsWith('http') ? '_blank' : undefined}
              rel={item.url.startsWith('http') ? 'noreferrer' : undefined}
            >
              {item.label}
            </a>
          ))}
        </div>
      )}
    </footer>
  );
}
