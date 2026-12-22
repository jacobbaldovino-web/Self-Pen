import React, { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab, insertNewlineAndIndent } from '@codemirror/commands';
import {
  bracketMatching,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
  HighlightStyle,
} from '@codemirror/language';
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  completionStatus,
} from '@codemirror/autocomplete';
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
  '.cm-tooltip-autocomplete > ul': {
    fontFamily: 'var(--font-mono)',
    fontSize: '12px',
  },
  '.cm-tooltip-autocomplete > ul > li': {
    padding: '4px 10px',
    borderRadius: '4px',
  },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
    backgroundColor: 'var(--accent-wash)',
    color: 'var(--accent-ink)',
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
  if (language === 'html') {
    return html({ autoCloseTags: true, matchClosingTags: true });
  }
  if (language === 'css') return css();
  return javascript();
}

/**
 * Returns true when a JS line before the cursor looks like a complete statement
 * that can safely receive an automatic trailing semicolon on Enter.
 */
function shouldInsertSemicolon(lineText) {
  // Strip trailing inline // comment for inspection
  const withoutComment = lineText.replace(/\/\/.*$/, '');
  const trimmed = withoutComment.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return false;
  // Already terminated or continuing a block / expression
  if (/[;{},:(\[.=+\-*/<>!&|?~^`]$/.test(trimmed)) return false;
  // Control-flow keywords without braces yet (e.g., if (x), for (...), else, do, try)
  if (/^(if|else|for|while|switch|catch|finally|do|try|function|class)\b/.test(trimmed)) return false;
  // Arrow function or object property shorthand lines
  if (trimmed.endsWith('=>')) return false;
  return true;
}

export default function CodePane({
  language,
  label,
  value,
  onChange,
  onRun,
  showHeader = true,
  onAskHint,
  autoSemicolon = false,
}) {
  const hostRef = useRef(null);
  const viewRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  const autoSemicolonRef = useRef(autoSemicolon);
  onChangeRef.current = onChange;
  onRunRef.current = onRun;
  autoSemicolonRef.current = autoSemicolon;

  useEffect(() => {
    if (!hostRef.current) return;

    const offlineLinter = linter(
      (view) => {
        const text = view.state.doc.toString();
        return getOfflineDiagnostics(language, text);
      },
      { delay: 400 }
    );

    const customKeymap = keymap.of([
      {
        key: 'Mod-Enter',
        run: () => {
          onRunRef.current?.();
          return true;
        },
      },
      {
        key: 'Enter',
        run: (view) => {
          // Let active autocomplete popup accept the selected suggestion first
          if (completionStatus(view.state) === 'active') return false;
          if (language !== 'js' || !autoSemicolonRef.current) return false;

          const { state } = view;
          const sel = state.selection.main;
          if (!sel.empty) return false;

          const line = state.doc.lineAt(sel.head);
          const beforeCursor = line.text.slice(0, sel.head - line.from);
          const afterCursor = line.text.slice(sel.head - line.from);

          // Only append semicolon when pressing Enter at the end of a statement line
          if (afterCursor.trim().length > 0) return false;
          if (!shouldInsertSemicolon(beforeCursor)) return false;

          view.dispatch({
            changes: { from: sel.head, to: sel.head, insert: ';' },
            selection: { anchor: sel.head + 1 },
          });
          return insertNewlineAndIndent(view);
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
        closeBrackets(),
        indentOnInput(),
        indentUnit.of('  '),
        getLanguageExtension(language),
        autocompletion({
          activateOnTyping: true,
          maxRenderedOptions: 12,
        }),
        syntaxHighlighting(pastelHighlightStyle),
        pastelEditorTheme,
        lintGutter(),
        offlineLinter,
        customKeymap,
        keymap.of([
          ...completionKeymap,
          ...closeBracketsKeymap,
          indentWithTab,
          ...defaultKeymap,
          ...historyKeymap,
        ]),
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
