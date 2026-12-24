import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ExternalLink, Lock } from 'lucide-react';
import { apiFetch } from '../utils/api.js';
import { buildPreviewSrcDoc } from '../utils/previewBuilder.js';

export default function EmbedPage() {
  const { slug } = useParams();
  const [pen, setPen] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('result');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setStatus(0);

    apiFetch(`/api/pens/${slug}`)
      .then((data) => {
        if (cancelled) return;
        setPen(data.pen);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || 'Unable to load pen.');
        setStatus(err.status || 0);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const srcDoc = useMemo(() => {
    if (!pen) return '';
    return buildPreviewSrcDoc({
      html: pen.html || '',
      css: pen.css || '',
      js: pen.js || '',
      channelId: `embed-${pen.slug}`,
      externalCss: Array.isArray(pen.external_css) ? pen.external_css : [],
      externalJs: Array.isArray(pen.external_js) ? pen.external_js : [],
    });
  }, [pen]);

  if (loading) {
    return (
      <div className="embed-shell embed-center">
        <span style={{ color: 'var(--ink-muted)', fontSize: 13 }}>Loading preview...</span>
      </div>
    );
  }

  if (error || !pen) {
    const isPrivate = status === 401 || status === 403;
    return (
      <div className="embed-shell embed-center">
        <div className="embed-error-card">
          {isPrivate && <Lock size={18} style={{ color: 'var(--warn)', marginBottom: 6 }} />}
          <div style={{ fontWeight: 600, fontSize: 14 }}>
            {isPrivate ? 'This pen is private' : 'Pen unavailable'}
          </div>
          <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
            {error || 'This pen could not be loaded.'}
          </p>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'result', label: 'Result' },
    { id: 'html', label: 'HTML' },
    { id: 'css', label: 'CSS' },
    { id: 'js', label: 'JS' },
  ];

  const codeContent =
    activeTab === 'html' ? pen.html : activeTab === 'css' ? pen.css : activeTab === 'js' ? pen.js : '';

  return (
    <div className="embed-shell">
      <header className="embed-bar">
        <div className="embed-tabs" role="tablist" aria-label="Embed view">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`embed-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="embed-meta">
          <span className="embed-title" title={pen.title}>
            {pen.title}
          </span>
          {pen.author && <span className="embed-author">by {pen.author}</span>}
          <a
            href={`/p/${pen.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="embed-open-link"
            title="Open in Self-Pen"
          >
            <span>Open</span>
            <ExternalLink size={12} />
          </a>
        </div>
      </header>

      <div className="embed-body">
        {activeTab === 'result' ? (
          <iframe
            title={pen.title}
            className="preview-iframe"
            sandbox="allow-scripts allow-modals allow-forms allow-popups"
            srcDoc={srcDoc}
          />
        ) : (
          <pre className="embed-code">
            <code>{codeContent || `/* Empty ${activeTab.toUpperCase()} */`}</code>
          </pre>
        )}
      </div>
    </div>
  );
}
