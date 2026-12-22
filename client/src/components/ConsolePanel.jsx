import React from 'react';
import { ChevronDown, ChevronUp, Trash2, Sparkles } from 'lucide-react';

export default function ConsolePanel({
  logs,
  isOpen,
  onToggle,
  onClear,
  aiAvailable,
  onAskHint,
}) {
  const errorCount = logs.filter((l) => l.level === 'error').length;
  const warnCount = logs.filter((l) => l.level === 'warn').length;

  return (
    <div className={`console-panel ${isOpen ? 'open' : ''}`}>
      <div
        className="console-header"
        onClick={onToggle}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onToggle();
        }}
        id="console-toggle"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span>Console</span>
          {errorCount > 0 && <span className="badge badge-error">{errorCount} error</span>}
          {warnCount > 0 && <span className="badge badge-warn">{warnCount} warn</span>}
          {errorCount === 0 && warnCount === 0 && logs.length > 0 && (
            <span className="badge badge-ok">{logs.length}</span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {logs.length > 0 && (
            <button
              type="button"
              className="btn btn-sm btn-icon"
              style={{ height: 22, width: 22 }}
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              title="Clear console"
              aria-label="Clear console"
            >
              <Trash2 size={12} />
            </button>
          )}
          {isOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
        </div>
      </div>

      {isOpen && (
        <div className="console-list" aria-live="polite">
          {logs.length === 0 ? (
            <div style={{ padding: '10px 12px', color: 'var(--ink-subtle)', fontSize: 12 }}>
              No console output yet. Use <code>console.log()</code> in JS to inspect values.
            </div>
          ) : (
            logs.map((entry, idx) => (
              <div key={idx} className={`console-row ${entry.level}`}>
                <span style={{ flex: 1 }}>
                  <span style={{ opacity: 0.55, marginRight: 6 }}>&gt;</span>
                  {entry.text}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                  {aiAvailable && entry.level === 'error' && (
                    <button
                      type="button"
                      className="btn btn-sm btn-soft"
                      style={{ height: 22, padding: '0 7px', fontSize: 11 }}
                      onClick={() => onAskHint({ language: 'js', error: entry.text })}
                    >
                      <Sparkles size={11} />
                      Hint
                    </button>
                  )}
                  <span className="console-time">{entry.time}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
