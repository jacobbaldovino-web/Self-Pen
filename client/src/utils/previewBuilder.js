function escapeAttr(url) {
  return String(url)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isSafeHttpUrl(url) {
  try {
    const parsed = new URL(String(url).trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildExternalTags(externalCss = [], externalJs = []) {
  const cssTags = (Array.isArray(externalCss) ? externalCss : [])
    .filter(isSafeHttpUrl)
    .map((url) => `<link rel="stylesheet" href="${escapeAttr(url.trim())}" />`)
    .join('\n');
  const jsTags = (Array.isArray(externalJs) ? externalJs : [])
    .filter(isSafeHttpUrl)
    .map((url) => `<script src="${escapeAttr(url.trim())}"><\/script>`)
    .join('\n');
  return { cssTags, jsTags };
}

function makeBridgeScript(channelId, jsLineOffset) {
  const safeChannel = JSON.stringify(String(channelId));
  return `<script>
(function () {
  var CHANNEL = ${safeChannel};
  var JS_OFFSET = ${Number(jsLineOffset) || 0};
  function formatArg(arg) {
    if (arg === undefined) return 'undefined';
    if (arg === null) return 'null';
    if (typeof arg === 'string') return arg;
    if (arg instanceof Error) return arg.name + ': ' + arg.message;
    try {
      return JSON.stringify(arg, null, 2);
    } catch (e) {
      return String(arg);
    }
  }
  function emit(level, args) {
    try {
      window.parent.postMessage({
        __selfpen: true,
        channel: CHANNEL,
        level: level,
        args: Array.prototype.slice.call(args).map(formatArg),
        time: new Date().toLocaleTimeString([], { hour12: false })
      }, '*');
    } catch (e) {}
  }
  ['log', 'info', 'warn', 'error'].forEach(function (level) {
    var orig = console[level];
    console[level] = function () {
      emit(level, arguments);
      if (orig) orig.apply(console, arguments);
    };
  });
  var origClear = console.clear;
  console.clear = function () {
    emit('clear', []);
    if (origClear) origClear.apply(console, arguments);
  };
  window.addEventListener('error', function (ev) {
    var msg = ev.message || 'Runtime error';
    if (ev.lineno) {
      var isInline = !ev.filename || ev.filename === 'about:srcdoc';
      var line = isInline && JS_OFFSET > 0 ? Math.max(1, ev.lineno - JS_OFFSET) : ev.lineno;
      msg += ' (line ' + line + ')';
    }
    emit('error', [msg]);
  });
  window.addEventListener('unhandledrejection', function (ev) {
    emit('error', ['Unhandled Promise Rejection: ' + formatArg(ev.reason)]);
  });
  window.addEventListener('message', function (ev) {
    var data = ev.data;
    if (!data || !data.__selfpen_eval || data.channel !== CHANNEL) return;
    try {
      var result = (0, eval)(data.code);
      emit('result', [result]);
    } catch (err) {
      emit('error', [err]);
    }
  });
})();
<\/script>`;
}

/**
 * Builds the sandboxed iframe HTML document with a safe postMessage console bridge.
 * Never grants allow-same-origin, so user scripts stay strictly isolated.
 */
export function buildPreviewSrcDoc({
  html = '',
  css = '',
  js = '',
  channelId = '',
  externalCss = [],
  externalJs = [],
}) {
  const safeJs = js.replace(/<\/script/gi, '<\\/script');
  const { cssTags, jsTags } = buildExternalTags(externalCss, externalJs);

  // Measure the exact line offset of the user's inline <script> block using a placeholder
  const prefixTemplate = (bridge) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
${cssTags}
<style>${css}</style>
${bridge}
</head>
<body>
${html}
${jsTags}
<script>
`;

  const placeholderBridge = makeBridgeScript(channelId, 0);
  const offset = prefixTemplate(placeholderBridge).split('\n').length - 1;
  const finalBridge = makeBridgeScript(channelId, offset);

  return `${prefixTemplate(finalBridge)}${safeJs}
<\/script>
</body>
</html>`;
}

export function buildStandaloneHtml({
  title = 'Self-Pen Export',
  html = '',
  css = '',
  js = '',
  externalCss = [],
  externalJs = [],
}) {
  const safeTitle = String(title).replace(/[<>]/g, '');
  const safeJs = js.replace(/<\/script/gi, '<\\/script');
  const { cssTags, jsTags } = buildExternalTags(externalCss, externalJs);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
${cssTags ? `  ${cssTags.replace(/\n/g, '\n  ')}\n` : ''}  <style>
${css}
  </style>
</head>
<body>
${html}
${jsTags ? `  ${jsTags.replace(/\n/g, '\n  ')}\n` : ''}  <script>
${safeJs}
  <\/script>
</body>
</html>
`;
}
