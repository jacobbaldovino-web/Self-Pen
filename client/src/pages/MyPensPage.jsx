import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Pencil, Share2, Download, Check, X } from 'lucide-react';
import { apiFetch } from '../utils/api.js';
import { useApp } from '../context/AppContext.jsx';
import ShareModal from '../components/ShareModal.jsx';
import ExportModal from '../components/ExportModal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import VisibilityBadge from '../components/VisibilityBadge.jsx';

export default function MyPensPage() {
  const { showToast } = useApp();
  const [pens, setPens] = useState([]);
  const [visibility, setVisibility] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Inline rename state
  const [renamingSlug, setRenamingSlug] = useState('');
  const [renameDraft, setRenameDraft] = useState('');
  const [renameBusy, setRenameBusy] = useState(false);

  // Modals
  const [sharePen, setSharePen] = useState(null);
  const [exportPen, setExportPen] = useState(null);
  const [deletePen, setDeletePen] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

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

  const startRename = (pen) => {
    setRenamingSlug(pen.slug);
    setRenameDraft(pen.title);
  };

  const cancelRename = () => {
    setRenamingSlug('');
    setRenameDraft('');
  };

  const submitRename = async (slug) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      showToast('Title cannot be empty');
      return;
    }
    setRenameBusy(true);
    try {
      const data = await apiFetch(`/api/pens/${slug}`, {
        method: 'PUT',
        body: { title: trimmed },
      });
      setPens((prev) => prev.map((p) => (p.slug === slug ? data.pen : p)));
      setRenamingSlug('');
      setRenameDraft('');
      showToast('Pen renamed');
    } catch (err) {
      showToast(err.message);
    } finally {
      setRenameBusy(false);
    }
  };

  const handleVisibilityChangeFor = async (slug, nextVisibility) => {
    try {
      const data = await apiFetch(`/api/pens/${slug}`, {
        method: 'PUT',
        body: { visibility: nextVisibility },
      });
      setPens((prev) => prev.map((p) => (p.slug === data.pen.slug ? data.pen : p)));
      setSharePen((prev) => (prev && prev.slug === data.pen.slug ? data.pen : prev));
      showToast(`Visibility set to ${nextVisibility}`);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleVisibilityChange = async (nextVisibility) => {
    if (!sharePen) return;
    await handleVisibilityChangeFor(sharePen.slug, nextVisibility);
  };

  const confirmDelete = async () => {
    if (!deletePen) return;
    setDeleteBusy(true);
    try {
      await apiFetch(`/api/pens/${deletePen.slug}`, { method: 'DELETE' });
      setPens((prev) => prev.filter((p) => p.slug !== deletePen.slug));
      setDeletePen(null);
      showToast('Pen deleted');
    } catch (err) {
      showToast(err.message);
    } finally {
      setDeleteBusy(false);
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
                      {renamingSlug === pen.slug ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            submitRename(pen.slug);
                          }}
                          style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                        >
                          <input
                            className="input"
                            style={{ padding: '4px 8px', height: 28, maxWidth: 220 }}
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') cancelRename();
                            }}
                            autoFocus
                            disabled={renameBusy}
                            aria-label="New pen title"
                          />
                          <button
                            type="submit"
                            className="btn btn-sm btn-primary btn-icon"
                            disabled={renameBusy}
                            title="Save title"
                            aria-label="Save title"
                          >
                            <Check size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-icon"
                            onClick={cancelRename}
                            disabled={renameBusy}
                            title="Cancel rename"
                            aria-label="Cancel rename"
                          >
                            <X size={13} />
                          </button>
                        </form>
                      ) : (
                        <Link to={`/p/${pen.slug}`} style={{ fontWeight: 600 }}>
                          {pen.title}
                        </Link>
                      )}
                    </td>
                    <td>
                      <VisibilityBadge
                        visibility={pen.visibility}
                        editable
                        onChange={(next) => handleVisibilityChangeFor(pen.slug, next)}
                      />
                    </td>
                    <td style={{ color: 'var(--ink-muted)' }}>
                      {new Date(pen.updated_at + 'Z').toLocaleString()}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => startRename(pen)}
                          title="Rename pen"
                          aria-label={`Rename ${pen.title}`}
                        >
                          <Pencil size={13} />
                          Rename
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setSharePen(pen)}
                          title="Share pen"
                          aria-label={`Share ${pen.title}`}
                        >
                          <Share2 size={13} />
                          Share
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setExportPen(pen)}
                          title="Export pen"
                          aria-label={`Export ${pen.title}`}
                        >
                          <Download size={13} />
                          Export
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger btn-icon"
                          onClick={() => setDeletePen(pen)}
                          title="Delete pen"
                          aria-label={`Delete ${pen.title}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sharePen && (
        <ShareModal
          pen={sharePen}
          onClose={() => setSharePen(null)}
          onVisibilityChange={handleVisibilityChange}
        />
      )}

      {exportPen && (
        <ExportModal
          title={exportPen.title}
          html={exportPen.html}
          css={exportPen.css}
          js={exportPen.js}
          externalCss={exportPen.external_css || []}
          externalJs={exportPen.external_js || []}
          onClose={() => setExportPen(null)}
        />
      )}

      {deletePen && (
        <ConfirmModal
          title="Delete pen?"
          message={`Permanently delete "${deletePen.title}"? This action cannot be undone.`}
          confirmLabel="Delete"
          danger
          busy={deleteBusy}
          onConfirm={confirmDelete}
          onCancel={() => setDeletePen(null)}
        />
      )}
    </div>
  );
}
