import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../utils/api.js';
import { useApp } from '../context/AppContext.jsx';

export default function MyPensPage() {
  const { showToast } = useApp();
  const [pens, setPens] = useState([]);
  const [visibility, setVisibility] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const load = (vis = visibility, q = query) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (vis) params.set('visibility', vis);
    if (q) params.set('q', q);
    apiFetch(`/api/pens/mine?${params.toString()}`)
      .then((data) => setPens(data.pens || []))
      .catch((err) => showToast(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load('', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDelete = async (slug) => {
    if (!window.confirm('Delete this pen permanently?')) return;
    try {
      await apiFetch(`/api/pens/${slug}`, { method: 'DELETE' });
      setPens((prev) => prev.filter((p) => p.slug !== slug));
      showToast('Pen deleted');
    } catch (err) {
      showToast(err.message);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>My Pens</h1>
          <p>All of your saved experiments across public, unlisted, and private views.</p>
        </div>
        <Link to="/" className="btn btn-primary">
          <Plus size={14} />
          New Pen
        </Link>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
        <input
          className="input"
          style={{ width: 240 }}
          placeholder="Filter by title..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            load(visibility, e.target.value);
          }}
        />
        <select
          className="select"
          style={{ width: 150 }}
          value={visibility}
          onChange={(e) => {
            setVisibility(e.target.value);
            load(e.target.value, query);
          }}
        >
          <option value="">All visibility</option>
          <option value="public">Public</option>
          <option value="unlisted">Unlisted</option>
          <option value="private">Private</option>
        </select>
      </div>

      {loading ? (
        <p style={{ color: 'var(--ink-muted)' }}>Loading your pens...</p>
      ) : pens.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ color: 'var(--ink-muted)', marginTop: 0 }}>You haven't saved any pens yet.</p>
          <Link to="/" className="btn btn-primary">Create your first pen</Link>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Visibility</th>
                  <th>Updated</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pens.map((pen) => (
                  <tr key={pen.slug}>
                    <td>
                      <Link to={`/p/${pen.slug}`} style={{ fontWeight: 600 }}>
                        {pen.title}
                      </Link>
                    </td>
                    <td>
                      <span className={`badge ${pen.visibility === 'private' ? 'badge-warn' : 'badge-accent'}`}>
                        {pen.visibility}
                      </span>
                    </td>
                    <td style={{ color: 'var(--ink-muted)' }}>
                      {new Date(pen.updated_at + 'Z').toLocaleString()}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleDelete(pen.slug)}
                        title="Delete pen"
                      >
                        <Trash2 size={13} />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
