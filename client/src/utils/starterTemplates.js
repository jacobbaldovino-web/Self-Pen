export function getStarterTemplates(config) {
  return [
    {
      id: 'default',
      name: 'Site Default',
      desc: "Admin's default starter",
      html: config?.starter_html || '',
      css: config?.starter_css || '',
      js: config?.starter_js || '',
    },
    {
      id: 'blank',
      name: 'Blank',
      desc: 'Clean empty panes',
      html: '',
      css: '',
      js: '',
    },
    {
      id: 'centered-card',
      name: 'Centered Card',
      desc: 'Soft card with button',
      html: `<main class="card">
  <span class="eyebrow">Hello</span>
  <h1>Centered Card</h1>
  <p>A calm, minimal layout to start prototyping ideas.</p>
  <button id="action" type="button">Clicked 0 times</button>
</main>`,
      css: `*, *::before, *::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  font-family: system-ui, -apple-system, sans-serif;
  background: #f5f3f0;
  color: #2f353b;
}

.card {
  width: min(100%, 380px);
  padding: 28px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid #e4e0d8;
  box-shadow: 0 8px 24px rgba(47, 53, 59, 0.06);
  text-align: center;
}

.eyebrow {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  background: #e9f0ec;
  color: #4f6f63;
}

h1 {
  margin: 14px 0 8px;
  font-size: 22px;
}

p {
  margin: 0 0 20px;
  font-size: 14px;
  line-height: 1.55;
  color: #636b73;
}

button {
  padding: 10px 18px;
  border: none;
  border-radius: 8px;
  background: #6f8f83;
  color: #ffffff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 150ms ease;
}

button:hover {
  background: #5e7c71;
}`,
      js: `const button = document.getElementById('action');
let count = 0;

button.addEventListener('click', () => {
  count += 1;
  button.textContent = \`Clicked \${count} \${count === 1 ? 'time' : 'times'}\`;
});`,
    },
    {
      id: 'flexbox-grid',
      name: 'Flexbox Grid',
      desc: 'Responsive card row',
      html: `<section class="grid">
  <article class="tile">
    <h2>One</h2>
    <p>Flexible column that wraps cleanly on narrow screens.</p>
  </article>
  <article class="tile">
    <h2>Two</h2>
    <p>Equal height items with gentle pastel borders.</p>
  </article>
  <article class="tile">
    <h2>Three</h2>
    <p>Resize the preview pane to test responsiveness.</p>
  </article>
</section>`,
      css: `*, *::before, *::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 28px;
  font-family: system-ui, -apple-system, sans-serif;
  background: #f6f4f1;
  color: #2f353b;
}

.grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  max-width: 900px;
  margin: 0 auto;
}

.tile {
  flex: 1 1 200px;
  padding: 20px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid #e3dfd9;
  box-shadow: 0 2px 8px rgba(47, 53, 59, 0.04);
}

.tile h2 {
  margin: 0 0 6px;
  font-size: 16px;
  color: #546e7a;
}

.tile p {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: #656e77;
}`,
      js: `console.log('Flexbox Grid ready — resize the preview to see wrapping.');`,
    },
    {
      id: 'canvas-starter',
      name: 'Canvas Starter',
      desc: 'Animated 2D canvas',
      html: `<canvas id="stage"></canvas>`,
      css: `body {
  margin: 0;
  overflow: hidden;
  background: #f5f3f0;
}

canvas {
  display: block;
  width: 100vw;
  height: 100vh;
}`,
      js: `const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const palette = ['#8fa89b', '#a8b7d4', '#d4a6ad', '#cbb89d'];
let width = 0;
let height = 0;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

resize();
window.addEventListener('resize', resize);

const dots = Array.from({ length: 18 }, (_, i) => ({
  x: Math.random() * width,
  y: Math.random() * height,
  r: 10 + Math.random() * 18,
  vx: (Math.random() - 0.5) * 0.9,
  vy: (Math.random() - 0.5) * 0.9,
  color: palette[i % palette.length],
}));

function draw() {
  ctx.clearRect(0, 0, width, height);
  for (const d of dots) {
    d.x += d.vx;
    d.y += d.vy;
    if (d.x < d.r || d.x > width - d.r) d.vx *= -1;
    if (d.y < d.r || d.y > height - d.r) d.vy *= -1;

    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fillStyle = d.color;
    ctx.globalAlpha = 0.7;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(draw);
}

draw();`,
    },
  ];
}
