/**
 * Lazy-loads Prettier standalone and language plugins on first format request
 * so the initial editor bundle stays small and fast.
 */
let prettierCache = null;

async function loadPrettier() {
  if (prettierCache) return prettierCache;
  const [prettier, htmlPlugin, cssPlugin, babelPlugin, estreePlugin] = await Promise.all([
    import('prettier/standalone'),
    import('prettier/plugins/html'),
    import('prettier/plugins/postcss'),
    import('prettier/plugins/babel'),
    import('prettier/plugins/estree'),
  ]);
  prettierCache = {
    format: prettier.format,
    plugins: [
      htmlPlugin.default || htmlPlugin,
      cssPlugin.default || cssPlugin,
      babelPlugin.default || babelPlugin,
      estreePlugin.default || estreePlugin,
    ],
  };
  return prettierCache;
}

const PARSERS = {
  html: 'html',
  css: 'css',
  js: 'babel',
};

export async function formatCode(language, source) {
  const parser = PARSERS[language];
  if (!parser || !source || !source.trim()) return source;
  const { format, plugins } = await loadPrettier();
  return format(source, {
    parser,
    plugins,
    tabWidth: 2,
    useTabs: false,
    semi: true,
    singleQuote: true,
    printWidth: 80,
  });
}

export async function formatAllCode({ html, css, js }) {
  const [nextHtml, nextCss, nextJs] = await Promise.all([
    formatCode('html', html),
    formatCode('css', css),
    formatCode('js', js),
  ]);
  return { html: nextHtml, css: nextCss, js: nextJs };
}
