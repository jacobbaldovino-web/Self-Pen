import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus } from 'lucide-react';
import { apiFetch } from '../utils/api.js';
import { buildPreviewSrcDoc } from '../utils/previewBuilder.js';

export default function ExplorePage() {
  const [pens, setPens] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = (q = '') => {
    setLoading(true);
    setError('');
    apiFetch(`/api/pens?q=${encodeURIComponent(q)}`)
      .then((data) => setPens(data.pens || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load('');
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    load(query);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Explore</h1>
          <p>Browse public pens shared on this Self-Pen instance.</p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <form onSubmit={handleSearch} style={{ display: 'flex', gap: 6 }}>
            <input
              className="input"
              style={{ width: 220 }}
              placeholder="Search pens or authors..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="btn">
              <Search size={14} />
              Search
            </button>
          </form>
          <Link to="/" className="btn btn-primary">
            <Plus size={14} />
            New Pen
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {loading && <p style={{ color: 'var(--ink-muted)' }}>Loading pens...</p>}

      {!loading && !error && pens.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ color: 'var(--ink-muted)', marginTop: 0 }}>
            No public pens found yet. Create one to kick things off!
          </p>
          <Link to="/" className="btn btn-primary">
            Start coding
          </Link>
        </div>
      )}

      {!loading && pens.length > 0 && (
        <div className="pens-grid">
          {pens.map((pen) => (
            <Link key={pen.slug} to={`/p/${pen.slug}`} className="pen-card" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="pen-card-preview">
                <iframe
                  title={pen.title}
                  sandbox="allow-scripts"
                  tabIndex={-1}
                  srcDoc={buildPreviewSrcDoc({
                    html: pen.html,
                    css: pen.css,
                    js: '',
                    channelId: pen.slug,
                  })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {pen.title}
                </strong>
                <span className="badge">by {pen.author}</span>
              </div>
              <span style={{ fontSize: 12, color: 'var(--ink-subtle)' }}>
                Updated {new Date(pen.updated_at + 'Z').toLocaleDateString()}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
