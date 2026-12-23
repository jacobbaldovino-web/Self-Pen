import React, { useState } from 'react';
import { X, FileCode, Archive } from 'lucide-react';
import { downloadSingleHtml, downloadZipBundle } from '../utils/exportUtils.js';

export default function ExportModal({
  title,
  html,
  css,
  js,
  externalCss = [],
  externalJs = [],
  onClose,
}) {
  const [busy, setBusy] = useState(false);

  const handleHtml = () => {
    downloadSingleHtml({ title, html, css, js, externalCss, externalJs });
    onClose();
  };

  const handleZip = async () => {
    setBusy(true);
    try {
      await downloadZipBundle({ title, html, css, js, externalCss, externalJs });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2>Export Pen</h2>
          <button type="button" className="btn btn-sm btn-icon" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--ink-muted)' }}>
          Download a standalone copy of <strong>{title || 'Untitled Pen'}</strong> to run anywhere locally.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            className="btn"
            style={{ height: 'auto', padding: '12px 14px', justifyContent: 'flex-start', gap: 12 }}
            onClick={handleHtml}
          >
            <FileCode size={20} style={{ color: 'var(--accent-ink)' }} />
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontWeight: 600 }}>Single HTML file</div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                Bundles HTML, CSS, and JS into one self-contained <code>.html</code> file.
              </div>
            </div>
          </button>

          <button
            type="button"
            className="btn"
            disabled={busy}
            style={{ height: 'auto', padding: '12px 14px', justifyContent: 'flex-start', gap: 12 }}
            onClick={handleZip}
          >
            <Archive size={20} style={{ color: 'var(--accent-ink)' }} />
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontWeight: 600 }}>{busy ? 'Creating ZIP...' : 'ZIP archive'}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                Separate <code>index.html</code>, <code>styles.css</code>, and <code>script.js</code> files.
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
