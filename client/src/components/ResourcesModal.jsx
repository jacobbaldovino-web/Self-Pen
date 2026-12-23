import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';

function isValidUrl(value) {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export default function ResourcesModal({
  externalCss = [],
  externalJs = [],
  onChange,
  onClose,
}) {
  const [cssInput, setCssInput] = useState('');
  const [jsInput, setJsInput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const addUrl = (kind) => {
    const raw = (kind === 'css' ? cssInput : jsInput).trim();
    if (!raw) return;
    if (!isValidUrl(raw)) {
      setError('Enter a valid http:// or https:// URL.');
      return;
    }
    setError('');
    if (kind === 'css') {
      if (!externalCss.includes(raw)) {
        onChange({ externalCss: [...externalCss, raw], externalJs });
      }
      setCssInput('');
    } else {
      if (!externalJs.includes(raw)) {
        onChange({ externalCss, externalJs: [...externalJs, raw] });
      }
      setJsInput('');
    }
  };

  const removeUrl = (kind, url) => {
    if (kind === 'css') {
      onChange({ externalCss: externalCss.filter((u) => u !== url), externalJs });
    } else {
      onChange({ externalCss, externalJs: externalJs.filter((u) => u !== url) });
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 'min(100%, 520px)' }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="resources-modal-title"
      >
        <div className="modal-header">
          <h2 id="resources-modal-title">External Resources</h2>
          <button type="button" className="btn btn-sm btn-icon" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--ink-muted)' }}>
          Attach external CDN stylesheets or scripts to this pen. They are included in both live preview and exports.
        </p>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 12 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="field">
            <label htmlFor="ext-css-input">Stylesheets (CSS)</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                id="ext-css-input"
                className="input"
                placeholder="https://cdn.jsdelivr.net/..."
                value={cssInput}
                onChange={(e) => setCssInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addUrl('css');
                  }
                }}
              />
              <button type="button" className="btn btn-soft btn-sm" style={{ height: 36 }} onClick={() => addUrl('css')}>
                <Plus size={14} /> Add
              </button>
            </div>
            {externalCss.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                {externalCss.map((url) => (
                  <div
                    key={url}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg)',
                      border: '1px solid var(--border)',
                      fontSize: 12,
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={url}>
                      {url}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger btn-icon"
                      style={{ height: 24, width: 24, flexShrink: 0 }}
                      onClick={() => removeUrl('css', url)}
                      aria-label={`Remove ${url}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="field">
            <label htmlFor="ext-js-input">Scripts (JS)</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                id="ext-js-input"
                className="input"
                placeholder="https://unpkg.com/..."
                value={jsInput}
                onChange={(e) => setJsInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addUrl('js');
                  }
                }}
              />
              <button type="button" className="btn btn-soft btn-sm" style={{ height: 36 }} onClick={() => addUrl('js')}>
                <Plus size={14} /> Add
              </button>
            </div>
            {externalJs.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                {externalJs.map((url) => (
                  <div
                    key={url}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg)',
                      border: '1px solid var(--border)',
                      fontSize: 12,
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={url}>
                      {url}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger btn-icon"
                      style={{ height: 24, width: 24, flexShrink: 0 }}
                      onClick={() => removeUrl('js', url)}
                      aria-label={`Remove ${url}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
