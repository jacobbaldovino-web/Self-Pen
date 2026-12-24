import React, { useEffect, useRef, useState } from 'react';
import { Globe, Link2, Lock, ChevronDown, Check } from 'lucide-react';

const VISIBILITY_OPTIONS = [
  { id: 'public', label: 'Public', icon: Globe },
  { id: 'unlisted', label: 'Unlisted', icon: Link2 },
  { id: 'private', label: 'Private', icon: Lock },
];

export default function VisibilityBadge({
  visibility,
  editable = false,
  busy = false,
  onChange,
  align = 'left',
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!visibility) return null;

  const badgeClass = `badge ${visibility === 'private' ? 'badge-warn' : 'badge-accent'}`;

  if (!editable || !onChange) {
    return <span className={badgeClass}>{visibility}</span>;
  }

  const handleSelect = (nextVisibility) => {
    setOpen(false);
    if (nextVisibility !== visibility) {
      onChange(nextVisibility);
    }
  };

  return (
    <div className="dropdown" ref={rootRef}>
      <button
        type="button"
        className={`${badgeClass} badge-clickable`}
        disabled={busy}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Visibility: ${visibility}. Click to change`}
        title="Click to change visibility"
      >
        <span>{visibility}</span>
        <ChevronDown size={11} />
      </button>

      {open && (
        <div
          className={`dropdown-menu visibility-menu ${align === 'right' ? 'dropdown-menu-right' : 'dropdown-menu-left'}`}
          role="menu"
        >
          {VISIBILITY_OPTIONS.map(({ id, label, icon: Icon }) => {
            const active = visibility === id;
            return (
              <button
                key={id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                className={`dropdown-item-btn ${active ? 'is-active' : ''}`}
                onClick={() => handleSelect(id)}
              >
                <Icon size={13} />
                <span style={{ flex: 1 }}>{label}</span>
                {active && <Check size={13} style={{ color: 'var(--accent-ink)' }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
