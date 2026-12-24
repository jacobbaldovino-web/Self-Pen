import React, { useState } from 'react';
import { X, Copy, Check, Globe, Link2, Lock } from 'lucide-react';

export default function ShareModal({ pen, onClose, onVisibilityChange }) {
  const [copied, setCopied] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [saving, setSaving] = useState(false);

  const shareUrl = pen?.slug ? `${window.location.origin}/p/${pen.slug}` : '';
  const embedUrl = pen?.slug ? `${window.location.origin}/embed/${pen.slug}` : '';
  const embedTitle = String(pen?.title || 'Self-Pen Embed').replace(/"/g, '&quot;');
  const embedCode = embedUrl
    ? `<iframe src="${embedUrl}" title="${embedTitle}" style="width:100%;height:360px;border:1px solid #e2ddd5;border-radius:10px;" loading="lazy" allowtransparency="true"></iframe>`
    : '';

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback
    }
  };

  const copyEmbed = async () => {
    try {
      await navigator.clipboard.writeText(embedCode);
      setCopiedEmbed(true);
      setTimeout(() => setCopiedEmbed(false), 1800);
    } catch {
      // Fallback
    }
  };

  const handleChange = async (visibility) => {
    if (!onVisibilityChange || visibility === pen.visibility) return;
    setSaving(true);
    try {
      await onVisibilityChange(visibility);
    } finally {
      setSaving(false);
    }
  };

  const options = [
    { id: 'public', label: 'Public', desc: 'Visible in Explore and via link', icon: Globe },
    { id: 'unlisted', label: 'Unlisted', desc: 'Hidden from Explore; anyone with link can view', icon: Link2 },
    { id: 'private', label: 'Private', desc: 'Only you and admins can view', icon: Lock },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2>Share Pen</h2>
          <button type="button" className="btn btn-sm btn-icon" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {!pen?.slug ? (
            <div className="alert alert-accent">
              Save this pen first to generate a shareable link.
            </div>
          ) : (
            <>
              <div className="field">
                <label>Visibility</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {options.map(({ id, label, desc, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      disabled={saving || !onVisibilityChange}
                      onClick={() => handleChange(id)}
                      className="btn"
                      style={{
                        height: 'auto',
                        padding: '10px 12px',
                        justifyContent: 'flex-start',
                        textAlign: 'left',
                        background: pen.visibility === id ? 'var(--accent-wash)' : 'var(--surface)',
                        borderColor: pen.visibility === id ? 'var(--accent-border)' : 'var(--border)',
                      }}
                    >
                      <Icon size={16} />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{label}</span>
                        <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{desc}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor="share-url-input">Share Link</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="share-url-input"
                    className="input"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.target.select()}
                  />
                  <button type="button" className="btn btn-primary" onClick={copyLink}>
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="field">
                <label htmlFor="share-embed-input">Embed Snippet</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <textarea
                    id="share-embed-input"
                    className="textarea textarea-code"
                    style={{ minHeight: 68, fontSize: 11.5 }}
                    readOnly
                    value={embedCode}
                    onFocus={(e) => e.target.select()}
                  />
                  <button type="button" className="btn btn-soft" onClick={copyEmbed} style={{ flexShrink: 0 }}>
                    {copiedEmbed ? <Check size={14} /> : <Copy size={14} />}
                    {copiedEmbed ? 'Copied' : 'Copy'}
                  </button>
                </div>
                {pen.visibility === 'private' && (
                  <span className="field-hint">
                    Private pens can only be viewed in embeds while signed in as the owner or an admin.
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
