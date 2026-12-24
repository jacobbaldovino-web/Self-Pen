import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Play,
  Save,
  GitFork,
  Share2,
  Download,
  PanelLeft,
  PanelRight,
  PanelTop,
  LayoutGrid,
  Layers,
  Sparkles,
  RotateCcw,
  Menu,
  Package,
  Wand2,
  Monitor,
  Tablet,
  Smartphone,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../utils/api.js';
import { buildPreviewSrcDoc } from '../utils/previewBuilder.js';
import { formatAllCode, formatCode } from '../utils/formatCode.js';
import CodePane from '../components/CodePane.jsx';
import ConsolePanel from '../components/ConsolePanel.jsx';
import ShareModal from '../components/ShareModal.jsx';
import ExportModal from '../components/ExportModal.jsx';
import ResourcesModal from '../components/ResourcesModal.jsx';
import AiHintPopover from '../components/AiHintPopover.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import VisibilityBadge from '../components/VisibilityBadge.jsx';
import { getStarterTemplates } from '../utils/starterTemplates.js';

const VALID_LAYOUTS = new Set(['left', 'right', 'top', 'quad', 'tabs']);

function readSavedLayout(fallback) {
  try {
    const saved = window.localStorage.getItem('selfpen_layout');
    if (saved && VALID_LAYOUTS.has(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return fallback || 'left';
}

function readSavedAutoSemicolon() {
  try {
    return window.localStorage.getItem('selfpen_auto_semicolon') === 'true';
  } catch {
    return false;
  }
}

function readSavedWordWrap() {
  try {
    return window.localStorage.getItem('selfpen_word_wrap') === 'true';
  } catch {
    return false;
  }
}

function readSavedFontSize() {
  try {
    const n = Number(window.localStorage.getItem('selfpen_font_size'));
    if (Number.isFinite(n) && n >= 11 && n <= 20) return n;
  } catch {
    // Ignore storage errors
  }
  return 13;
}

function makeSnapshot({ title, html, css, js, externalCss, externalJs }) {
  return JSON.stringify({ title, html, css, js, externalCss, externalJs });
}

export default function EditorPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { config, user, updatePreferences, showToast } = useApp();
  const prefs = user?.preferences;

  const [penMeta, setPenMeta] = useState(null);
  const [title, setTitle] = useState('Untitled Pen');
  const [html, setHtml] = useState(config?.starter_html || '');
  const [css, setCss] = useState(config?.starter_css || '');
  const [js, setJs] = useState(config?.starter_js || '');
  const [externalCss, setExternalCss] = useState([]);
  const [externalJs, setExternalJs] = useState([]);
  const [layout, setLayoutState] = useState(
    () => prefs?.layout || readSavedLayout(config?.default_layout)
  );
  const [autoSemicolon, setAutoSemicolonState] = useState(() =>
    prefs ? Boolean(prefs.auto_semicolon) : readSavedAutoSemicolon()
  );
  const [wordWrap, setWordWrapState] = useState(() =>
    prefs ? Boolean(prefs.word_wrap) : readSavedWordWrap()
  );
  const [fontSize, setFontSizeState] = useState(() =>
    prefs?.font_size || readSavedFontSize()
  );
  const tabSize = prefs?.tab_size === 4 ? 4 : 2;
  const [activeTab, setActiveTab] = useState('html');
  const [autoRun, setAutoRunState] = useState(() =>
    prefs?.auto_run !== null && prefs?.auto_run !== undefined
      ? Boolean(prefs.auto_run)
      : config?.auto_run !== false
  );
  const [viewport, setViewport] = useState('full');
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [splitPct, setSplitPct] = useState(48);
  const [dragging, setDragging] = useState(false);
  const [quadColPct, setQuadColPct] = useState(50);
  const [quadRowPct, setQuadRowPct] = useState(50);
  const [quadDrag, setQuadDrag] = useState(null); // 'col' | 'row' | 'both' | null

  const setLayout = useCallback(
    (nextLayout) => {
      setLayoutState(nextLayout);
      try {
        window.localStorage.setItem('selfpen_layout', nextLayout);
      } catch {
        // Ignore storage errors
      }
      if (user) updatePreferences({ layout: nextLayout });
    },
    [user, updatePreferences]
  );

  const setAutoRun = useCallback(
    (enabled) => {
      setAutoRunState(enabled);
      if (user) updatePreferences({ auto_run: enabled });
    },
    [user, updatePreferences]
  );

  const setAutoSemicolon = useCallback(
    (enabled) => {
      setAutoSemicolonState(enabled);
      try {
        window.localStorage.setItem('selfpen_auto_semicolon', String(enabled));
      } catch {
        // Ignore storage errors
      }
      if (user) updatePreferences({ auto_semicolon: enabled });
    },
    [user, updatePreferences]
  );

  const setWordWrap = useCallback(
    (enabled) => {
      setWordWrapState(enabled);
      try {
        window.localStorage.setItem('selfpen_word_wrap', String(enabled));
      } catch {
        // Ignore storage errors
      }
      if (user) updatePreferences({ word_wrap: enabled });
    },
    [user, updatePreferences]
  );

  const setFontSize = useCallback(
    (nextSize) => {
      const clamped = Math.max(11, Math.min(20, nextSize));
      setFontSizeState(clamped);
      try {
        window.localStorage.setItem('selfpen_font_size', String(clamped));
      } catch {
        // Ignore storage errors
      }
      if (user) updatePreferences({ font_size: clamped });
    },
    [user, updatePreferences]
  );

  const [logs, setLogs] = useState([]);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [runCounter, setRunCounter] = useState(1);
  const [srcDoc, setSrcDoc] = useState('');
  const [channelId, setChannelId] = useState('');

  const [loadingPen, setLoadingPen] = useState(Boolean(slug));
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formatting, setFormatting] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState(null);
  const [draftVisibility, setDraftVisibility] = useState('public');
  const [aiContext, setAiContext] = useState(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState('');

  const starterTemplates = useMemo(() => getStarterTemplates(config), [config]);

  const workspaceRef = useRef(null);
  const optionsRef = useRef(null);
  const iframeRef = useRef(null);
  const isOwner = Boolean(user && penMeta && (user.id === penMeta.user_id || user.role === 'admin'));
  const aiAvailable = Boolean(config?.ai_enabled && (user || config?.ai_allow_guests));
  const externalCount = externalCss.length + externalJs.length;

  const isDirty = useMemo(() => {
    if (!savedSnapshot) return false;
    return makeSnapshot({ title, html, css, js, externalCss, externalJs }) !== savedSnapshot;
  }, [savedSnapshot, title, html, css, js, externalCss, externalJs]);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (!optionsOpen) return;
    const onPointerDown = (e) => {
      if (optionsRef.current && !optionsRef.current.contains(e.target)) {
        setOptionsOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOptionsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [optionsOpen]);

  const executePreview = useCallback(
    (
      nextHtml = html,
      nextCss = css,
      nextJs = js,
      nextExtCss = externalCss,
      nextExtJs = externalJs
    ) => {
      const nextChannel = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setChannelId(nextChannel);
      setLogs([]);
      setSrcDoc(
        buildPreviewSrcDoc({
          html: nextHtml,
          css: nextCss,
          js: nextJs,
          channelId: nextChannel,
          externalCss: nextExtCss,
          externalJs: nextExtJs,
        })
      );
      setRunCounter((c) => c + 1);
    },
    [html, css, js, externalCss, externalJs]
  );

  // Load existing pen or reset to starter template
  useEffect(() => {
    let cancelled = false;
    if (!slug) {
      setPenMeta(null);
      setTitle('Untitled Pen');
      setDraftVisibility('public');
      const sHtml = config?.starter_html || '';
      const sCss = config?.starter_css || '';
      const sJs = config?.starter_js || '';
      setHtml(sHtml);
      setCss(sCss);
      setJs(sJs);
      setExternalCss([]);
      setExternalJs([]);
      setSavedSnapshot(
        makeSnapshot({
          title: 'Untitled Pen',
          html: sHtml,
          css: sCss,
          js: sJs,
          externalCss: [],
          externalJs: [],
        })
      );
      setLayoutState(readSavedLayout(config?.default_layout));
      setAutoRun(config?.auto_run !== false);
      setLoadError('');
      setLoadingPen(false);
      executePreview(sHtml, sCss, sJs, [], []);
      return;
    }

    setLoadingPen(true);
    setLoadError('');
    apiFetch(`/api/pens/${slug}`)
      .then((data) => {
        if (cancelled) return;
        const p = data.pen;
        const extCss = Array.isArray(p.external_css) ? p.external_css : [];
        const extJs = Array.isArray(p.external_js) ? p.external_js : [];
        setPenMeta(p);
        setTitle(p.title);
        setHtml(p.html);
        setCss(p.css);
        setJs(p.js);
        setExternalCss(extCss);
        setExternalJs(extJs);
        setSavedSnapshot(
          makeSnapshot({
            title: p.title,
            html: p.html,
            css: p.css,
            js: p.js,
            externalCss: extCss,
            externalJs: extJs,
          })
        );
        setLayoutState(p.layout || readSavedLayout(config?.default_layout));
        executePreview(p.html, p.css, p.js, extCss, extJs);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingPen(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  // Debounced auto-run
  useEffect(() => {
    if (!autoRun || loadingPen || loadError) return;
    const timer = setTimeout(() => {
      executePreview(html, css, js, externalCss, externalJs);
    }, 380);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html, css, js, externalCss, externalJs, autoRun]);

  // Listen to sandboxed console messages
  useEffect(() => {
    const onMessage = (event) => {
      const data = event.data;
      if (!data || !data.__selfpen || data.channel !== channelId) return;
      if (data.level === 'clear') {
        setLogs([]);
        return;
      }
      const text = Array.isArray(data.args) ? data.args.join(' ') : '';
      setLogs((prev) => [...prev.slice(-199), { level: data.level, text, time: data.time || '' }]);
      if (data.level === 'error') {
        setConsoleOpen(true);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [channelId]);

  // Drag resizer
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (layout === 'top') {
        const pct = ((e.clientY - rect.top) / rect.height) * 100;
        setSplitPct(Math.max(22, Math.min(78, pct)));
      } else if (layout === 'right') {
        const pct = ((rect.right - e.clientX) / rect.width) * 100;
        setSplitPct(Math.max(22, Math.min(78, pct)));
      } else {
        const pct = ((e.clientX - rect.left) / rect.width) * 100;
        setSplitPct(Math.max(22, Math.min(78, pct)));
      }
    };
    const onUp = () => setDragging(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [dragging, layout]);

  // Drag resizer (quad layout)
  useEffect(() => {
    if (!quadDrag) return;
    const onMove = (e) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (quadDrag === 'col' || quadDrag === 'both') {
        const pct = ((e.clientX - rect.left) / rect.width) * 100;
        setQuadColPct(Math.max(20, Math.min(80, pct)));
      }
      if (quadDrag === 'row' || quadDrag === 'both') {
        const pct = ((e.clientY - rect.top) / rect.height) * 100;
        setQuadRowPct(Math.max(20, Math.min(80, pct)));
      }
    };
    const onUp = () => setQuadDrag(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [quadDrag]);

  const applyTemplate = useCallback(
    (tpl) => {
      setHtml(tpl.html);
      setCss(tpl.css);
      setJs(tpl.js);
      executePreview(tpl.html, tpl.css, tpl.js, externalCss, externalJs);
      showToast(`Applied "${tpl.name}" template`);
    },
    [executePreview, externalCss, externalJs, showToast]
  );

  const requestTemplate = useCallback(
    (tpl) => {
      setOptionsOpen(false);
      if (isDirty) {
        setPendingTemplate(tpl);
      } else {
        applyTemplate(tpl);
      }
    },
    [isDirty, applyTemplate]
  );

  const handleSave = async () => {
    if (!user) {
      showToast('Sign in to save your pen');
      navigate('/auth');
      return;
    }
    setSaving(true);
    try {
      if (penMeta?.slug && isOwner) {
        const data = await apiFetch(`/api/pens/${penMeta.slug}`, {
          method: 'PUT',
          body: {
            title,
            html,
            css,
            js,
            layout,
            visibility: penMeta.visibility,
            external_css: externalCss,
            external_js: externalJs,
          },
        });
        setPenMeta(data.pen);
        setSavedSnapshot(makeSnapshot({ title, html, css, js, externalCss, externalJs }));
        showToast('Saved changes');
      } else {
        const data = await apiFetch('/api/pens', {
          method: 'POST',
          body: {
            title,
            html,
            css,
            js,
            layout,
            visibility: draftVisibility,
            external_css: externalCss,
            external_js: externalJs,
          },
        });
        setPenMeta(data.pen);
        setSavedSnapshot(makeSnapshot({ title, html, css, js, externalCss, externalJs }));
        showToast('Pen saved');
        navigate(`/p/${data.pen.slug}`, { replace: true });
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRef = useRef(handleSave);
  handleSaveRef.current = handleSave;

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleFormatPane = useCallback(
    async (lang) => {
      setFormatting(true);
      try {
        if (lang === 'html') setHtml(await formatCode('html', html));
        else if (lang === 'css') setCss(await formatCode('css', css));
        else if (lang === 'js') setJs(await formatCode('js', js));
        showToast(`Formatted ${lang.toUpperCase()}`);
      } catch (err) {
        showToast(`Format failed: ${err.message.split('\n')[0]}`);
      } finally {
        setFormatting(false);
      }
    },
    [html, css, js, showToast]
  );

  const handleFormatAll = async () => {
    setFormatting(true);
    try {
      const formatted = await formatAllCode({ html, css, js });
      setHtml(formatted.html);
      setCss(formatted.css);
      setJs(formatted.js);
      showToast('Code formatted');
    } catch (err) {
      showToast(`Format failed: ${err.message.split('\n')[0]}`);
    } finally {
      setFormatting(false);
    }
  };

  const handleFork = async () => {
    if (!user) {
      showToast('Sign in to fork this pen');
      navigate('/auth');
      return;
    }
    if (!penMeta?.slug) return;
    setSaving(true);
    try {
      const data = await apiFetch(`/api/pens/${penMeta.slug}/fork`, {
        method: 'POST',
        body: { html, css, js, layout, external_css: externalCss, external_js: externalJs },
      });
      setPenMeta(data.pen);
      setTitle(data.pen.title);
      setSavedSnapshot(
        makeSnapshot({
          title: data.pen.title,
          html,
          css,
          js,
          externalCss,
          externalJs,
        })
      );
      showToast('Forked to your pens');
      navigate(`/p/${data.pen.slug}`);
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleVisibilityChange = async (visibility) => {
    if (!penMeta?.slug || !isOwner) return;
    try {
      const data = await apiFetch(`/api/pens/${penMeta.slug}`, {
        method: 'PUT',
        body: { visibility },
      });
      setPenMeta(data.pen);
      showToast(`Visibility set to ${visibility}`);
    } catch (err) {
      showToast(err.message);
    }
  };

  const editorsStyle = useMemo(() => {
    if (layout === 'top') return { height: `${splitPct}%`, width: '100%' };
    return { width: `${splitPct}%`, height: '100%' };
  }, [layout, splitPct]);

  if (loadError) {
    return (
      <div className="center-page">
        <div className="card center-card" style={{ textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>Unable to open pen</h2>
          <p style={{ color: 'var(--ink-muted)' }}>{loadError}</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
            Create New Pen
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {config?.welcome_message && !bannerDismissed && !slug && (
        <div className="welcome-banner">
          <span>{config.welcome_message}</span>
          <button
            type="button"
            className="btn btn-sm btn-icon"
            style={{ height: 22, width: 22, background: 'transparent', border: 'none' }}
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss welcome message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="editor-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <input
            className="pen-title-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Pen title"
            placeholder="Untitled Pen"
            id="pen-title-input"
          />
          {penMeta?.author && (
            <span className="badge" title="Pen author">
              by {penMeta.author}
            </span>
          )}
          {penMeta?.visibility ? (
            <VisibilityBadge
              visibility={penMeta.visibility}
              editable={isOwner}
              onChange={handleVisibilityChange}
            />
          ) : (
            user && (
              <VisibilityBadge
                visibility={draftVisibility}
                editable
                onChange={(next) => {
                  setDraftVisibility(next);
                  showToast(`Visibility set to ${next} (on save)`);
                }}
              />
            )
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm btn-icon"
            onClick={() => executePreview()}
            id="btn-run"
            title="Run preview (Ctrl/Cmd + Enter)"
            aria-label="Run preview"
          >
            <Play size={13} fill="currentColor" />
          </button>

          <button
            type="button"
            className="btn btn-sm btn-icon"
            disabled={saving}
            onClick={handleSave}
            id="btn-save"
            title={saving ? 'Saving...' : penMeta && !isOwner ? 'Save copy' : 'Save'}
            aria-label={saving ? 'Saving...' : penMeta && !isOwner ? 'Save copy' : 'Save'}
          >
            <Save size={14} />
          </button>

          {aiAvailable && (
            <button
              type="button"
              className="btn btn-soft btn-sm btn-icon"
              onClick={() => setAiContext({ language: activeTab, error: '' })}
              id="btn-ai-hint"
              title="Syntax Hint"
              aria-label="Syntax Hint"
            >
              <Sparkles size={14} />
            </button>
          )}

          <div className="dropdown" ref={optionsRef}>
            <button
              type="button"
              className={`btn btn-sm btn-icon ${optionsOpen ? 'btn-soft' : ''}`}
              onClick={() => setOptionsOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={optionsOpen}
              aria-label="Editor menu"
              title="Menu"
              id="btn-editor-options"
            >
              <Menu size={15} />
            </button>

            {optionsOpen && (
              <div className="dropdown-menu" style={{ minWidth: 236 }} role="menu">
                <div className="dropdown-section-label">Layout</div>
                <div style={{ padding: '2px 8px 6px' }}>
                  <div className="segmented" style={{ width: '100%' }} role="group" aria-label="Editor layout">
                    <button
                      type="button"
                      style={{ flex: 1, justifyContent: 'center' }}
                      className={layout === 'left' ? 'active' : ''}
                      onClick={() => setLayout('left')}
                      title="Editors left, preview right"
                      aria-label="Editors left, preview right"
                    >
                      <PanelLeft size={14} />
                    </button>
                    <button
                      type="button"
                      style={{ flex: 1, justifyContent: 'center' }}
                      className={layout === 'right' ? 'active' : ''}
                      onClick={() => setLayout('right')}
                      title="Preview left, editors right"
                      aria-label="Preview left, editors right"
                    >
                      <PanelRight size={14} />
                    </button>
                    <button
                      type="button"
                      style={{ flex: 1, justifyContent: 'center' }}
                      className={layout === 'top' ? 'active' : ''}
                      onClick={() => setLayout('top')}
                      title="Top row code (CodePen style)"
                      aria-label="Top row code"
                    >
                      <PanelTop size={14} />
                    </button>
                    <button
                      type="button"
                      style={{ flex: 1, justifyContent: 'center' }}
                      className={layout === 'quad' ? 'active' : ''}
                      onClick={() => setLayout('quad')}
                      title="4 quadrants (JSFiddle style)"
                      aria-label="4 quadrants"
                    >
                      <LayoutGrid size={14} />
                    </button>
                    <button
                      type="button"
                      style={{ flex: 1, justifyContent: 'center' }}
                      className={layout === 'tabs' ? 'active' : ''}
                      onClick={() => setLayout('tabs')}
                      title="Tabbed editors"
                      aria-label="Tabbed editors"
                    >
                      <Layers size={14} />
                    </button>
                  </div>
                </div>

                <div className="dropdown-divider" />
                <div className="dropdown-section-label">Editor</div>

                <label className="dropdown-item-toggle">
                  <span>
                    Auto-run preview
                    <span className="dropdown-item-sub">Re-run automatically as you type</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={autoRun}
                    onChange={(e) => setAutoRun(e.target.checked)}
                    id="toggle-auto-run"
                  />
                </label>

                <label className="dropdown-item-toggle">
                  <span>
                    Auto semicolons (JS)
                    <span className="dropdown-item-sub">Add missing &ldquo;;&rdquo; on Enter</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={autoSemicolon}
                    onChange={(e) => setAutoSemicolon(e.target.checked)}
                    id="toggle-auto-semicolon"
                  />
                </label>

                <label className="dropdown-item-toggle">
                  <span>Word wrap</span>
                  <input
                    type="checkbox"
                    checked={wordWrap}
                    onChange={(e) => setWordWrap(e.target.checked)}
                    id="toggle-word-wrap"
                  />
                </label>

                <div className="dropdown-item-toggle" style={{ cursor: 'default' }}>
                  <span>Font size</span>
                  <div className="stepper-control">
                    <button
                      type="button"
                      onClick={() => setFontSize(fontSize - 1)}
                      disabled={fontSize <= 11}
                      aria-label="Decrease font size"
                    >
                      &minus;
                    </button>
                    <span>{fontSize}px</span>
                    <button
                      type="button"
                      onClick={() => setFontSize(fontSize + 1)}
                      disabled={fontSize >= 20}
                      aria-label="Increase font size"
                    >
                      +
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  className="dropdown-item-btn"
                  disabled={formatting}
                  id="btn-format-code"
                  onClick={() => {
                    setOptionsOpen(false);
                    handleFormatAll();
                  }}
                >
                  <Wand2 size={14} />
                  <span style={{ flex: 1 }}>{formatting ? 'Formatting...' : 'Format code'}</span>
                  <span style={{ fontSize: 10.5, color: 'var(--ink-subtle)' }}>Shift+Alt+F</span>
                </button>

                <div className="dropdown-divider" />
                <div className="dropdown-section-label">Templates</div>
                <div className="dropdown-template-grid" role="group" aria-label="Starter templates">
                  {starterTemplates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      className="dropdown-template-btn"
                      title={tpl.desc}
                      onClick={() => requestTemplate(tpl)}
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>

                <div className="dropdown-divider" />
                <div className="dropdown-section-label">Pen</div>

                <button
                  type="button"
                  className="dropdown-item-btn"
                  id="btn-external-resources"
                  onClick={() => {
                    setOptionsOpen(false);
                    setResourcesOpen(true);
                  }}
                >
                  <Package size={14} />
                  <span style={{ flex: 1 }}>External resources</span>
                  {externalCount > 0 && <span className="badge badge-accent">{externalCount}</span>}
                </button>

                {penMeta && (
                  <button
                    type="button"
                    className="dropdown-item-btn"
                    disabled={saving}
                    id="btn-fork"
                    onClick={() => {
                      setOptionsOpen(false);
                      handleFork();
                    }}
                  >
                    <GitFork size={14} />
                    Fork pen
                  </button>
                )}

                <button
                  type="button"
                  className="dropdown-item-btn"
                  id="btn-share"
                  onClick={() => {
                    setOptionsOpen(false);
                    setShareOpen(true);
                  }}
                >
                  <Share2 size={14} />
                  Share
                </button>

                <button
                  type="button"
                  className="dropdown-item-btn"
                  id="btn-export"
                  onClick={() => {
                    setOptionsOpen(false);
                    setExportOpen(true);
                  }}
                >
                  <Download size={14} />
                  Export
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <main
        className={`workspace layout-${layout} ${previewExpanded ? 'preview-expanded' : ''}`}
        ref={workspaceRef}
        style={
          layout === 'quad' && !previewExpanded
            ? {
                gridTemplateColumns: `${quadColPct}% 4px 1fr`,
                gridTemplateRows: `${quadRowPct}% 4px 1fr`,
              }
            : undefined
        }
      >
        {(() => {
          const previewWidth =
            viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%';
          const handleEvalConsole = (code) => {
            const time = new Date().toLocaleTimeString([], { hour12: false });
            setLogs((prev) => [...prev.slice(-199), { level: 'command', text: code, time }]);
            iframeRef.current?.contentWindow?.postMessage(
              { __selfpen_eval: true, channel: channelId, code },
              '*'
            );
          };
          const previewNode = (
            <div className="preview-region">
              <div className="preview-header">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  Preview
                  {viewport !== 'full' && (
                    <span style={{ fontWeight: 500, letterSpacing: 0, opacity: 0.75 }}>
                      ({previewWidth})
                    </span>
                  )}
                </span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <div className="preview-viewport-controls" role="group" aria-label="Preview viewport">
                    <button
                      type="button"
                      className={`preview-ctrl-btn ${viewport === 'full' ? 'active' : ''}`}
                      onClick={() => setViewport('full')}
                      title="Desktop / Full width"
                      aria-label="Full width preview"
                    >
                      <Monitor size={12} />
                    </button>
                    <button
                      type="button"
                      className={`preview-ctrl-btn ${viewport === 'tablet' ? 'active' : ''}`}
                      onClick={() => setViewport('tablet')}
                      title="Tablet (768px)"
                      aria-label="Tablet preview"
                    >
                      <Tablet size={12} />
                    </button>
                    <button
                      type="button"
                      className={`preview-ctrl-btn ${viewport === 'mobile' ? 'active' : ''}`}
                      onClick={() => setViewport('mobile')}
                      title="Mobile (390px)"
                      aria-label="Mobile preview"
                    >
                      <Smartphone size={12} />
                    </button>
                  </div>
                  <button
                    type="button"
                    className="preview-ctrl-btn"
                    onClick={() => setPreviewExpanded((v) => !v)}
                    title={previewExpanded ? 'Exit full preview' : 'Expand preview'}
                    aria-label={previewExpanded ? 'Exit full preview' : 'Expand preview'}
                    id="btn-expand-preview"
                  >
                    {previewExpanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
                  </button>
                  <button
                    type="button"
                    className="preview-ctrl-btn"
                    onClick={() => executePreview()}
                    title="Reload preview"
                    aria-label="Reload preview"
                  >
                    <RotateCcw size={12} />
                  </button>
                </div>
              </div>
              <div className="preview-iframe-wrap">
                <iframe
                  ref={iframeRef}
                  key={runCounter}
                  title="Live Preview"
                  className={`preview-iframe ${viewport !== 'full' ? 'viewport-constrained' : ''}`}
                  style={{ width: previewWidth, maxWidth: '100%' }}
                  sandbox="allow-scripts allow-modals allow-forms allow-popups"
                  srcDoc={srcDoc}
                />
              </div>
              <ConsolePanel
                logs={logs}
                isOpen={consoleOpen}
                onToggle={() => setConsoleOpen((o) => !o)}
                onClear={() => setLogs([])}
                onEval={handleEvalConsole}
                aiAvailable={aiAvailable}
                onAskHint={setAiContext}
              />
            </div>
          );

          if (layout === 'quad') {
            return (
              <>
                <div className="quad-cell quad-cell-tl">
                  <CodePane
                    language="html"
                    label="HTML"
                    value={html}
                    onChange={setHtml}
                    onRun={() => executePreview()}
                    onSave={handleSave}
                    onFormat={handleFormatPane}
                    wordWrap={wordWrap}
                    fontSize={fontSize}
                    tabSize={tabSize}
                  />
                </div>
                <div
                  className={`splitter splitter-vertical quad-splitter-col ${
                    quadDrag === 'col' || quadDrag === 'both' ? 'dragging' : ''
                  }`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQuadDrag('col');
                  }}
                  role="separator"
                  aria-orientation="vertical"
                  aria-label="Resize left and right columns"
                />
                <div className="quad-cell quad-cell-tr">
                  <CodePane
                    language="js"
                    label="JS"
                    value={js}
                    onChange={setJs}
                    onRun={() => executePreview()}
                    onSave={handleSave}
                    onFormat={handleFormatPane}
                    wordWrap={wordWrap}
                    fontSize={fontSize}
                    tabSize={tabSize}
                    autoSemicolon={autoSemicolon}
                  />
                </div>
                <div
                  className={`splitter splitter-horizontal quad-splitter-row ${
                    quadDrag === 'row' || quadDrag === 'both' ? 'dragging' : ''
                  }`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQuadDrag('row');
                  }}
                  role="separator"
                  aria-orientation="horizontal"
                  aria-label="Resize top and bottom rows"
                />
                <div
                  className={`quad-splitter-cross ${quadDrag === 'both' ? 'dragging' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQuadDrag('both');
                  }}
                  title="Drag to resize all quadrants"
                  aria-hidden="true"
                />
                <div className="quad-cell quad-cell-bl">
                  <CodePane
                    language="css"
                    label="CSS"
                    value={css}
                    onChange={setCss}
                    onRun={() => executePreview()}
                    onSave={handleSave}
                    onFormat={handleFormatPane}
                    wordWrap={wordWrap}
                    fontSize={fontSize}
                    tabSize={tabSize}
                  />
                </div>
                <div className="quad-cell quad-cell-br">{previewNode}</div>
              </>
            );
          }

          return (
            <>
              <div className="editors-region" style={editorsStyle}>
                {layout === 'tabs' ? (
                  <>
                    <div className="editor-tabs-bar" role="tablist">
                      {[
                        { id: 'html', label: 'HTML' },
                        { id: 'css', label: 'CSS' },
                        { id: 'js', label: 'JS' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={activeTab === tab.id}
                          className={`editor-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                          onClick={() => setActiveTab(tab.id)}
                        >
                          <span className={`lang-dot lang-dot-${tab.id}`} />
                          {tab.label}
                        </button>
                      ))}
                    </div>
                    <CodePane
                      language={activeTab}
                      label={activeTab.toUpperCase()}
                      value={activeTab === 'html' ? html : activeTab === 'css' ? css : js}
                      onChange={activeTab === 'html' ? setHtml : activeTab === 'css' ? setCss : setJs}
                      onRun={() => executePreview()}
                      onSave={handleSave}
                      onFormat={handleFormatPane}
                      wordWrap={wordWrap}
                      fontSize={fontSize}
                      tabSize={tabSize}
                      showHeader={false}
                      autoSemicolon={activeTab === 'js' ? autoSemicolon : false}
                    />
                  </>
                ) : (
                  <>
                    <CodePane
                      language="html"
                      label="HTML"
                      value={html}
                      onChange={setHtml}
                      onRun={() => executePreview()}
                      onSave={handleSave}
                      onFormat={handleFormatPane}
                      wordWrap={wordWrap}
                      fontSize={fontSize}
                      tabSize={tabSize}
                    />
                    <CodePane
                      language="css"
                      label="CSS"
                      value={css}
                      onChange={setCss}
                      onRun={() => executePreview()}
                      onSave={handleSave}
                      onFormat={handleFormatPane}
                      wordWrap={wordWrap}
                      fontSize={fontSize}
                      tabSize={tabSize}
                    />
                    <CodePane
                      language="js"
                      label="JS"
                      value={js}
                      onChange={setJs}
                      onRun={() => executePreview()}
                      onSave={handleSave}
                      onFormat={handleFormatPane}
                      wordWrap={wordWrap}
                      fontSize={fontSize}
                      tabSize={tabSize}
                      autoSemicolon={autoSemicolon}
                    />
                  </>
                )}
              </div>

              <div
                className={`splitter ${layout === 'top' ? 'splitter-horizontal' : 'splitter-vertical'} ${
                  dragging ? 'dragging' : ''
                }`}
                onMouseDown={() => setDragging(true)}
                role="separator"
                aria-orientation={layout === 'top' ? 'horizontal' : 'vertical'}
              />

              {previewNode}
            </>
          );
        })()}
      </main>

      {shareOpen && (
        <ShareModal
          pen={penMeta}
          onClose={() => setShareOpen(false)}
          onVisibilityChange={isOwner ? handleVisibilityChange : null}
        />
      )}

      {exportOpen && (
        <ExportModal
          title={title}
          html={html}
          css={css}
          js={js}
          externalCss={externalCss}
          externalJs={externalJs}
          onClose={() => setExportOpen(false)}
        />
      )}

      {resourcesOpen && (
        <ResourcesModal
          externalCss={externalCss}
          externalJs={externalJs}
          onChange={({ externalCss: nextCss, externalJs: nextJs }) => {
            setExternalCss(nextCss);
            setExternalJs(nextJs);
          }}
          onClose={() => setResourcesOpen(false)}
        />
      )}

      {aiContext && (
        <AiHintPopover
          context={aiContext}
          codeByLang={{ html, css, js }}
          onClose={() => setAiContext(null)}
        />
      )}

      {pendingTemplate && (
        <ConfirmModal
          title="Replace unsaved code?"
          message={`You have unsaved edits. Applying the "${pendingTemplate.name}" template will replace the HTML, CSS, and JS panes.`}
          confirmLabel="Apply Template"
          danger
          onConfirm={() => {
            const tpl = pendingTemplate;
            setPendingTemplate(null);
            applyTemplate(tpl);
          }}
          onCancel={() => setPendingTemplate(null)}
        />
      )}
    </>
  );
}
