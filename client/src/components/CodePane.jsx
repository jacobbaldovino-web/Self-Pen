import React, { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, indentOnInput, syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { linter, lintGutter } from '@codemirror/lint';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { tags as t } from '@lezer/highlight';
import { Sparkles } from 'lucide-react';
import { getOfflineDiagnostics } from '../utils/syntaxHints.js';

const pastelHighlightStyle = HighlightStyle.define([
  { tag: t.tagName, color: 'var(--syn-tag)', fontWeight: '500' },
  { tag: t.angleBracket, color: 'var(--ink-subtle)' },
  { tag: t.attributeName, color: 'var(--syn-attr)' },
  { tag: [t.string, t.attributeValue], color: 'var(--syn-string)' },
  { tag: t.keyword, color: 'var(--syn-keyword)', fontWeight: '500' },
  { tag: [t.propertyName, t.variableName], color: 'var(--syn-prop)' },
  { tag: t.function(t.variableName), color: 'var(--syn-func)' },
  { tag: [t.number, t.bool, t.null, t.color], color: 'var(--syn-number)' },
  { tag: t.comment, color: 'var(--syn-comment)', fontStyle: 'italic' },
  { tag: t.operator, color: 'var(--ink-muted)' },
  { tag: t.className, color: 'var(--syn-tag)' },
]);

const pastelEditorTheme = EditorView.theme({
  '&': {
    backgroundColor: 'var(--surface)',
    color: 'var(--ink)',
  },
  '.cm-content': {
    padding: '10px 0',
    caretColor: 'var(--accent)',
    fontFamily: 'var(--font-mono)',
  },
  '.cm-gutters': {
    backgroundColor: 'var(--surface)',
    color: 'var(--ink-subtle)',
    border: 'none',
    paddingRight: '4px',
  },
  '.cm-activeLine': {
    backgroundColor: 'color-mix(in srgb, var(--accent-wash) 45%, transparent)',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'color-mix(in srgb, var(--accent-wash) 55%, transparent)',
    color: 'var(--ink-muted)',
  },
  '.cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--accent-wash) !important',
  },
  '.cm-tooltip': {
    backgroundColor: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    boxShadow: 'var(--shadow-sm)',
    color: 'var(--ink)',
    fontSize: '12px',
  },
  '.cm-diagnostic': {
    padding: '6px 10px',
    fontFamily: 'var(--font-ui)',
  },
  '.cm-diagnostic-error': {
    borderLeft: '3px solid var(--error)',
  },
  '.cm-diagnostic-warning': {
    borderLeft: '3px solid var(--warn)',
  },
  '.cm-diagnostic-info': {
    borderLeft: '3px solid var(--accent)',
  },
});

function getLanguageExtension(language) {
  if (language === 'html') return html();
  if (language === 'css') return css();
  return javascript();
}

export default function CodePane({
  language,
  label,
  value,
  onChange,
  onRun,
  showHeader = true,
  onAskHint,
}) {
  const hostRef = useRef(null);
  const viewRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  onChangeRef.current = onChange;
  onRunRef.current = onRun;

  useEffect(() => {
    if (!hostRef.current) return;

    const offlineLinter = linter(
      (view) => {
        const text = view.state.doc.toString();
        return getOfflineDiagnostics(language, text);
      },
      { delay: 400 }
    );

    const runShortcut = keymap.of([
      {
        key: 'Mod-Enter',
        run: () => {
          onRunRef.current?.();
          return true;
        },
      },
    ]);

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        bracketMatching(),
        indentOnInput(),
        getLanguageExtension(language),
        syntaxHighlighting(pastelHighlightStyle),
        pastelEditorTheme,
        lintGutter(),
        offlineLinter,
        runShortcut,
        keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current?.(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Recreate editor only when language switches
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  // Keep CodeMirror synced when pen is loaded or reset externally
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (value !== current) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  return (
    <section className="code-pane" aria-label={`${label} editor`}>
      {showHeader && (
        <div className="code-pane-header">
          <span>
            <span className={`lang-dot lang-dot-${language}`} />
            {label}
          </span>
          {onAskHint && (
            <button
              type="button"
              className="btn btn-sm"
              style={{ height: 22, padding: '0 7px', fontSize: 11 }}
              onClick={() => onAskHint({ language, error: '' })}
              title={`Ask AI for a quick ${label} syntax hint`}
            >
              <Sparkles size={11} />
              Hint
            </button>
          )}
        </div>
      )}
      <div className="code-pane-body" ref={hostRef} />
    </section>
  );
}
