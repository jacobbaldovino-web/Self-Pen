import React, { useEffect, useRef } from 'react';
import { Compartment, EditorState } from '@codemirror/state';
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
import { search, searchKeymap } from '@codemirror/search';
import { linter, lintGutter } from '@codemirror/lint';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { tags as t } from '@lezer/highlight';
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
  '.cm-selectionMatch': {
    backgroundColor: 'color-mix(in srgb, var(--accent) 18%, transparent)',
    borderRadius: '2px',
  },
  '.cm-searchMatch': {
    backgroundColor: 'color-mix(in srgb, var(--warn) 28%, transparent)',
    borderRadius: '2px',
  },
  '.cm-searchMatch.cm-searchMatch-selected': {
    backgroundColor: 'color-mix(in srgb, var(--accent) 32%, transparent)',
  },
  '.cm-panels': {
    backgroundColor: 'var(--surface-subtle)',
    color: 'var(--ink)',
    borderBottom: '1px solid var(--border)',
    fontFamily: 'var(--font-ui)',
    fontSize: '12px',
  },
  '.cm-panel.cm-search': {
    padding: '6px 10px',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '4px 6px',
  },
  '.cm-panel.cm-search input, .cm-panel.cm-search button, .cm-panel.cm-search label': {
    fontFamily: 'var(--font-ui)',
    fontSize: '12px',
    margin: '0',
  },
  '.cm-panel.cm-search .cm-textfield': {
    border: '1px solid var(--border)',
    borderRadius: '6px',
    padding: '3px 7px',
    backgroundColor: 'var(--surface)',
    color: 'var(--ink)',
  },
  '.cm-panel.cm-search .cm-textfield:focus': {
    outline: 'none',
    borderColor: 'var(--accent)',
    boxShadow: '0 0 0 2px var(--accent-wash)',
  },
  '.cm-panel.cm-search .cm-button': {
    border: '1px solid var(--border)',
    borderRadius: '6px',
    padding: '3px 8px',
    backgroundImage: 'none',
    backgroundColor: 'var(--surface)',
    color: 'var(--ink)',
    cursor: 'pointer',
  },
  '.cm-panel.cm-search .cm-button:hover': {
    backgroundColor: 'var(--surface-hover)',
  },
  '.cm-panel.cm-search button[name="close"]': {
    color: 'var(--ink-muted)',
    fontSize: '15px',
    lineHeight: '1',
    padding: '2px 5px',
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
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

function shouldInsertSemicolon(lineText) {
  const withoutComment = lineText.replace(/\/\/.*$/, '');
  const trimmed = withoutComment.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return false;
  if (/[;{},:(\[.=+\-*/<>!&|?~^`]$/.test(trimmed)) return false;
  if (/^(if|else|for|while|switch|catch|finally|do|try|function|class)\b/.test(trimmed)) return false;
  if (trimmed.endsWith('=>')) return false;
  return true;
}

export default function CodePane({
  language,
  label,
  value,
  onChange,
  onRun,
  onSave,
  onFormat,
  showHeader = true,
  autoSemicolon = false,
  wordWrap = false,
  fontSize = 13,
  tabSize = 2,
}) {
  const hostRef = useRef(null);
  const viewRef = useRef(null);
  const wrapCompartmentRef = useRef(new Compartment());
  const tabCompartmentRef = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  const onSaveRef = useRef(onSave);
  const onFormatRef = useRef(onFormat);
  const autoSemicolonRef = useRef(autoSemicolon);
  onChangeRef.current = onChange;
  onRunRef.current = onRun;
  onSaveRef.current = onSave;
  onFormatRef.current = onFormat;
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
        key: 'Mod-s',
        preventDefault: true,
        run: () => {
          onSaveRef.current?.();
          return true;
        },
      },
      {
        key: 'Shift-Alt-f',
        preventDefault: true,
        run: () => {
          onFormatRef.current?.(language);
          return true;
        },
      },
      {
        key: 'Enter',
        run: (view) => {
          if (completionStatus(view.state) === 'active') return false;
          if (language !== 'js' || !autoSemicolonRef.current) return false;

          const { state } = view;
          const sel = state.selection.main;
          if (!sel.empty) return false;

          const line = state.doc.lineAt(sel.head);
          const beforeCursor = line.text.slice(0, sel.head - line.from);
          const afterCursor = line.text.slice(sel.head - line.from);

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
        tabCompartmentRef.current.of(indentUnit.of(' '.repeat(tabSize === 4 ? 4 : 2))),
        wrapCompartmentRef.current.of(wordWrap ? EditorView.lineWrapping : []),
        search({ top: true }),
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
          ...searchKeymap,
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

  // Toggle word wrap live without losing cursor or undo history
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: wrapCompartmentRef.current.reconfigure(wordWrap ? EditorView.lineWrapping : []),
    });
  }, [wordWrap]);

  // Update indent unit live when tab size changes
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: tabCompartmentRef.current.reconfigure(
        indentUnit.of(' '.repeat(tabSize === 4 ? 4 : 2))
      ),
    });
  }, [tabSize]);

  // Keep CodeMirror synced when pen is loaded, formatted, or reset externally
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
    <section
      className="code-pane"
      aria-label={`${label} editor`}
      style={{ '--editor-font-size': `${fontSize}px` }}
    >
      {showHeader && (
        <div className="code-pane-header">
          <span>
            <span className={`lang-dot lang-dot-${language}`} />
            {label}
          </span>
        </div>
      )}
      <div className="code-pane-body" ref={hostRef} />
    </section>
  );
}
