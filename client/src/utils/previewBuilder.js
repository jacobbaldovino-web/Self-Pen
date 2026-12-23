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
  const safeChannel = JSON.stringify(String(channelId));
  const safeJs = js.replace(/<\/script/gi, '<\\/script');
  const { cssTags, jsTags } = buildExternalTags(externalCss, externalJs);

  const bridgeScript = `
<script>
(function () {
  var CHANNEL = ${safeChannel};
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
    if (ev.lineno) msg += ' (line ' + ev.lineno + ')';
    emit('error', [msg]);
  });
  window.addEventListener('unhandledrejection', function (ev) {
    emit('error', ['Unhandled Promise Rejection: ' + formatArg(ev.reason)]);
  });
})();
<\/script>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
${cssTags}
<style>${css}</style>
${bridgeScript}
</head>
<body>
${html}
${jsTags}
<script>
${safeJs}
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
