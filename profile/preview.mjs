import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const PORT = Number(process.env.PORT || 4173);

function renderColumn(mode, config) {
  const isDark = mode === 'dark';
  const bgPage = isDark ? '#0D1117' : '#FFFFFF';
  const bgReadme = isDark ? '#0D1117' : '#FFFFFF';
  const border = isDark ? '#30363D' : '#D0D7DE';
  const text = isDark ? '#E6EDF3' : '#1F2328';
  const muted = isDark ? '#8B949E' : '#656D76';
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const cardImg = (name, width = '100%') =>
    `<img src="/profile/cards/${name}-${mode}.svg" style="width:${width};display:block;border-radius:10px;" alt="${name} (${mode})" />`;

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((proj, off) => {
      const idx = i + off + 1;
      return `<a href="${proj.url}" target="_blank" rel="noreferrer" style="width:49%;display:inline-block;">${cardImg(`project-${idx}`, '100%')}</a>`;
    });
    projectRows.push(`<div class="row-2">${pair.join('')}</div>`);
  }

  const linkRow = links
    .map((lnk, idx) => {
      return `<a href="${lnk.url}" target="_blank" rel="noreferrer" style="width:23.5%;display:inline-block;">${cardImg(`link-${idx + 1}`, '100%')}</a>`;
    })
    .join('');

  return `
  <section class="theme-frame" style="background:${bgPage};color:${text};border:1px solid ${border};">
    <div class="frame-bar" style="border-bottom:1px solid ${border};color:${muted};">
      <span><strong>${config.username}</strong> / README.md</span>
      <span class="pill" style="border:1px solid ${border};">${mode.toUpperCase()} MODE · 896px GitHub README width</span>
    </div>
    <div class="readme-box" style="background:${bgReadme};">
      ${cardImg('header')}
      ${cardImg('about')}
      ${cardImg('stack')}
      <div class="row-2">
        <div style="width:49%;">${cardImg('stats')}</div>
        <div style="width:49%;">${cardImg('languages')}</div>
      </div>
      ${cardImg('streak')}
      ${cardImg('projects-header')}
      ${projectRows.join('\n')}
      <div class="row-4">${linkRow}</div>
      ${cardImg('footer')}
    </div>
  </section>`;
}

function buildPreviewHtml() {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${config.username} — GitHub Profile README Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 20px 60px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: #161b22;
      color: #e6edf3;
    }
    .toolbar {
      max-width: 960px;
      margin: 0 auto 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .toolbar h1 { font-size: 18px; margin: 0; font-weight: 600; }
    .tabs { display: flex; gap: 8px; }
    .tabs button {
      border: 1px solid #30363d;
      background: #21262d;
      color: #e6edf3;
      padding: 7px 14px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
    }
    .tabs button.active { background: #e1141a; border-color: #e1141a; color: #fff; }
    .stack {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 32px;
    }
    .theme-frame {
      width: 100%;
      max-width: 930px;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 18px 50px rgba(0, 0, 0, 0.35);
    }
    .frame-bar {
      padding: 12px 18px;
      font-size: 13px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .pill {
      font-size: 11px;
      padding: 3px 8px;
      border-radius: 999px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .readme-box {
      max-width: 896px;
      margin: 0 auto;
      padding: 20px 16px 28px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .row-2 {
      display: flex;
      justify-content: space-between;
      align-items: stretch;
      gap: 2%;
    }
    .row-4 {
      display: flex;
      justify-content: space-between;
      align-items: stretch;
      gap: 2%;
    }
    .hidden { display: none; }
  </style>
</head>
<body>
  <div class="toolbar">
    <h1>GitHub Profile README Preview — @${config.username}</h1>
    <div class="tabs">
      <button id="btn-both" class="active" onclick="setView('both')">Dark + Light</button>
      <button id="btn-dark" onclick="setView('dark')">Dark only</button>
      <button id="btn-light" onclick="setView('light')">Light only</button>
    </div>
  </div>
  <div class="stack">
    <div id="wrap-dark" style="width:100%;display:flex;justify-content:center;">${renderColumn('dark', config)}</div>
    <div id="wrap-light" style="width:100%;display:flex;justify-content:center;">${renderColumn('light', config)}</div>
  </div>
  <script>
    function setView(mode) {
      document.getElementById('wrap-dark').classList.toggle('hidden', mode === 'light');
      document.getElementById('wrap-light').classList.toggle('hidden', mode === 'dark');
      for (const m of ['both', 'dark', 'light']) {
        document.getElementById('btn-' + m).classList.toggle('active', m === mode);
      }
    }
  </script>
</body>
</html>`;
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(buildPreviewHtml());
    return;
  }

  const safePath = path.normalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const filePath = path.join(ROOT_DIR, safePath);
  if (!filePath.startsWith(ROOT_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime =
    ext === '.svg'
      ? 'image/svg+xml'
      : ext === '.json'
        ? 'application/json'
        : ext === '.html'
          ? 'text/html'
          : 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}`);
});
