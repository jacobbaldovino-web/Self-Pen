/**
 * Lightweight, zero-dependency offline syntax hints for HTML, CSS, and JS.
 * Runs entirely in the browser via @codemirror/lint.
 */

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

export function lintHtml(text) {
  const diagnostics = [];
  const stack = [];
  const tagRe = /<!--[\s\S]*?-->|<\/?([a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*)?\/?>/g;
  let match;

  while ((match = tagRe.exec(text)) !== null) {
    const full = match[0];
    if (full.startsWith('<!--') || full.startsWith('<!')) continue;
    const tag = (match[1] || '').toLowerCase();
    if (!tag || VOID_TAGS.has(tag)) continue;

    const isClose = full.startsWith('</');
    const isSelfClose = full.endsWith('/>');
    if (isSelfClose) continue;

    if (!isClose) {
      stack.push({ tag, from: match.index, to: match.index + full.length });
    } else {
      const idx = stack.map((s) => s.tag).lastIndexOf(tag);
      if (idx === -1) {
        diagnostics.push({
          from: match.index,
          to: match.index + full.length,
          severity: 'error',
          message: `Unexpected closing tag </${tag}> with no matching opening tag.`,
        });
      } else {
        while (stack.length - 1 > idx) {
          const unclosed = stack.pop();
          diagnostics.push({
            from: unclosed.from,
            to: unclosed.to,
            severity: 'warning',
            message: `Unclosed <${unclosed.tag}> tag before </${tag}>.`,
          });
        }
        stack.pop();
      }
    }
  }

  for (const unclosed of stack) {
    diagnostics.push({
      from: unclosed.from,
      to: unclosed.to,
      severity: 'warning',
      message: `Tag <${unclosed.tag}> appears to be unclosed.`,
    });
  }

  return diagnostics;
}

export function lintCss(text) {
  const diagnostics = [];
  const stripped = text.replace(/\/\*[\s\S]*?\*\//g, (m) => ' '.repeat(m.length));

  // Unbalanced braces check
  const openStack = [];
  for (let i = 0; i < stripped.length; i++) {
    if (stripped[i] === '{') openStack.push(i);
    if (stripped[i] === '}') {
      if (openStack.length === 0) {
        diagnostics.push({
          from: i,
          to: i + 1,
          severity: 'error',
          message: 'Extra closing brace "}" with no matching "{".',
        });
      } else {
        openStack.pop();
      }
    }
  }
  for (const pos of openStack) {
    diagnostics.push({
      from: pos,
      to: pos + 1,
      severity: 'error',
      message: 'Unclosed brace "{" — add a matching "}".',
    });
  }

  // Empty or suspicious declaration hints inside blocks
  const blockRe = /\{([^{}]*)\}/g;
  let block;
  while ((block = blockRe.exec(stripped)) !== null) {
    const body = block[1];
    const bodyOffset = block.index + 1;
    const lines = body.split('\n');
    let cursor = 0;
    for (const raw of lines) {
      const trimmed = raw.trim();
      if (
        trimmed &&
        !trimmed.startsWith('@') &&
        trimmed.includes(':') &&
        !trimmed.endsWith(';') &&
        !trimmed.endsWith('{') &&
        !trimmed.endsWith(',')
      ) {
        const start = bodyOffset + cursor + raw.indexOf(trimmed);
        diagnostics.push({
          from: start,
          to: start + trimmed.length,
          severity: 'info',
          message: 'Hint: CSS declarations usually end with a semicolon ";".',
        });
      }
      cursor += raw.length + 1;
    }
  }

  return diagnostics;
}

export function lintJs(text) {
  const diagnostics = [];
  if (!text.trim()) return diagnostics;

  try {
    // Syntax-only parse check without executing any user code
    // eslint-disable-next-line no-new-func
    new Function(text);
  } catch (err) {
    const message = err?.message || 'JavaScript syntax error.';
    // Attempt to point near the last line if line number isn't exposed
    const from = Math.max(0, text.length - 1);
    const to = text.length;
    diagnostics.push({
      from: Math.min(from, to),
      to,
      severity: 'error',
      message: `SyntaxError: ${message}`,
    });
  }

  // Subtle hint for loose equality
  const eqRe = /([^=!<>])==([^=])/g;
  let m;
  while ((m = eqRe.exec(text)) !== null) {
    const start = m.index + 1;
    diagnostics.push({
      from: start,
      to: start + 2,
      severity: 'info',
      message: 'Hint: Consider using strict equality "===" instead of "==".',
    });
  }

  return diagnostics;
}

export function getOfflineDiagnostics(language, code) {
  if (language === 'html') return lintHtml(code);
  if (language === 'css') return lintCss(code);
  if (language === 'js') return lintJs(code);
  return [];
}
