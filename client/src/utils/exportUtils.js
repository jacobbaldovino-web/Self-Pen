import JSZip from 'jszip';
import { buildExternalTags, buildStandaloneHtml } from './previewBuilder.js';

function slugifyFilename(title) {
  const clean = String(title || 'self-pen')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'self-pen';
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSingleHtml({ title, html, css, js, externalCss = [], externalJs = [] }) {
  const doc = buildStandaloneHtml({ title, html, css, js, externalCss, externalJs });
  const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
  triggerDownload(blob, `${slugifyFilename(title)}.html`);
}

export async function downloadZipBundle({ title, html, css, js, externalCss = [], externalJs = [] }) {
  const zip = new JSZip();
  const safeTitle = String(title || 'Self-Pen Export').replace(/[<>]/g, '');
  const { cssTags, jsTags } = buildExternalTags(externalCss, externalJs);

  const indexHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
${cssTags ? `  ${cssTags.replace(/\n/g, '\n  ')}\n` : ''}  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
${html}
${jsTags ? `  ${jsTags.replace(/\n/g, '\n  ')}\n` : ''}  <script src="./script.js"></script>
</body>
</html>
`;

  zip.file('index.html', indexHtml);
  zip.file('styles.css', css || '');
  zip.file('script.js', js || '');

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, `${slugifyFilename(title)}.zip`);
}
