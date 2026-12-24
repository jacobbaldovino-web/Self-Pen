import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  const [menuPos, setMenuPos] = useState(null);
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  const updatePosition = () => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuWidth = 148;
    const estimatedHeight = 112;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight + 12 && rect.top > estimatedHeight + 12;

    let left = align === 'right' ? rect.right - menuWidth : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - menuWidth - 8));

    setMenuPos({
      position: 'fixed',
      left,
      top: openUp ? undefined : rect.bottom + 6,
      bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
      width: menuWidth,
      zIndex: 120,
    });
  };

  useLayoutEffect(() => {
    if (open) {
      updatePosition();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (
        btnRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onViewportChange = () => updatePosition();

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onViewportChange, true);
    window.addEventListener('resize', onViewportChange);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onViewportChange, true);
      window.removeEventListener('resize', onViewportChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, align]);

  if (!visibility) return null;

  const badgeClass = `badge ${visibility === 'private' ? 'badge-warn' : 'badge-accent'}`;
  const ActiveIcon = visibility === 'private' ? Lock : visibility === 'unlisted' ? Link2 : Globe;

  if (!editable || !onChange) {
    return (
      <span className={badgeClass}>
        <ActiveIcon size={11} />
        <span>{visibility}</span>
      </span>
    );
  }

  const handleSelect = (nextVisibility) => {
    setOpen(false);
    if (nextVisibility !== visibility) {
      onChange(nextVisibility);
    }
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`${badgeClass} badge-clickable`}
        disabled={busy}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Visibility: ${visibility}. Click to change`}
        title="Click to change visibility"
      >
        <ActiveIcon size={11} />
        <span>{visibility}</span>
        <ChevronDown size={11} />
      </button>

      {open &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            className="dropdown-menu visibility-menu"
            style={menuPos}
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
          </div>,
          document.body
        )}
    </>
  );
}
