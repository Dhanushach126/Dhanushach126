import { buildEmbeddedFontCss } from './fonts.mjs';
import { renderIcon } from './icons.mjs';
import { buildPixelTextGrid } from './pixel-font.mjs';
import {
  allocatePercentages,
  escapeXml,
  formatCompactNumber,
  formatDateRange,
  seededRandom,
  shortHash,
  wrapText,
} from './utils.mjs';

const LANGUAGE_COLORS = {
  TypeScript: '#3178C6',
  JavaScript: '#F7DF1E',
  Dart: '#0175C2',
  Python: '#3776AB',
  'C#': '#9B4F96',
  Java: '#F89820',
  HTML: '#E34F26',
  CSS: '#663399',
  'C++': '#00599C',
  C: '#555555',
  Kotlin: '#7F52FF',
  Go: '#00ADD8',
  Rust: '#DEA584',
  Shell: '#89E051',
};

const BASE_ANIM_CSS = `
  text { font-family: 'JetBrains Mono', monospace; }
  .sq { opacity: 1; transform: none; transform-box: fill-box; transform-origin: center; }
  .reveal { opacity: 1; transform: none; }
  @media (prefers-reduced-motion: reduce) {
    * { animation: none !important; }
  }
`;

async function wrapSvg({ width, height, label, extraCss, body }) {
  const fontCss = await buildEmbeddedFontCss(body);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(label)}">
  <style>
${fontCss}
${BASE_ANIM_CSS}
${extraCss}
  </style>
${body}
</svg>
`;
}

function cardFrame(w, h, p) {
  return `  <rect x="0.75" y="0.75" width="${w - 1.5}" height="${h - 1.5}" rx="14" fill="${p.card}" stroke="${p.border}" stroke-width="1.5"/>`;
}

function sectionHeader(title, cmd, p, { rightBadge = null, width = 1280 } = {}) {
  const cmdX = 56 + title.length * 9.6 + 14;
  let out = `
  <rect x="34" y="24" width="10" height="10" rx="2.5" fill="${p.squares[3]}"/>
  <text x="52" y="34" font-size="14" font-weight="700" fill="${p.text}">${escapeXml(title)}</text>
  <text x="${cmdX}" y="34" font-size="13.5" font-weight="400" fill="${p.textSecondary}">${escapeXml(cmd)}</text>`;

  if (rightBadge) {
    const bw = rightBadge.length * 7.6 + 22;
    const bx = width - 30 - bw;
    out += `
  <rect x="${bx}" y="18" width="${bw}" height="24" rx="6" fill="${p.tile}" stroke="${p.border}" stroke-width="1"/>
  <text x="${bx + bw / 2}" y="34" font-size="11.5" font-weight="400" text-anchor="middle" fill="${p.textSecondary}">${escapeXml(rightBadge)}</text>`;
  }
  return out;
}

/**
 * 1. HEADER CARD (1280 x 420)
 */
export async function renderHeaderCard({ config, portraitMatrix, mode, p }) {
  const w = 1280;
  const h = 420;
  const fgColor = p.squares[3];
  const peakColor = mode === 'dark' ? '#FF353B' : '#C90F15';
  const shimmerColor = mode === 'dark' ? '#FF9A9D' : '#FF767A';
  const nameRestColor = mode === 'dark' ? '#FF2E34' : '#E1141A';

  // Left: 40x40 portrait grid
  const pSize = 7.3;
  const pPitch = 8.8;
  const pOriginX = 42;
  const pOriginY = 35;

  const portraitRects = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const level = portraitMatrix[y][x];
      const rx = (pOriginX + x * pPitch).toFixed(1);
      const ry = (pOriginY + y * pPitch).toFixed(1);

      if (level === 0) {
        portraitRects.push(
          `    <rect x="${rx}" y="${ry}" width="${pSize}" height="${pSize}" rx="1.6" fill="${p.portrait[0]}"/>`
        );
      } else {
        const shadeIdx = mode === 'light' ? 8 - level : level;
        const fill = p.portrait[shadeIdx];
        const delay = (x * 0.02 + y * 0.015).toFixed(3);
        portraitRects.push(
          `    <rect class="p-sq" style="animation-delay:${delay}s" x="${rx}" y="${ry}" width="${pSize}" height="${pSize}" rx="1.6" fill="${fill}"/>`
        );
      }
    }
  }

  // Right: 5x7 pixel name on contribution grid
  const pixelGrid = buildPixelTextGrid(config.headerName || config.username, {
    padX: 1,
    padY: 2,
  });
  const areaX = 438;
  const availW = w - areaX - 42;
  const pitch = Math.min(20, Math.floor((availW / pixelGrid.cols) * 10) / 10);
  const sq = Math.round(pitch * 0.82 * 10) / 10;
  const sqRx = Math.max(2, Math.round(sq * 0.2 * 10) / 10);
  const gridH = (pixelGrid.rows - 1) * pitch + sq;
  const nameOriginY = Math.round(48 + Math.max(0, (216 - gridH) / 2));

  const rand = seededRandom(`${config.headerName || config.username}-grid`);
  const nameRects = [];

  for (let r = 0; r < pixelGrid.rows; r++) {
    for (let c = 0; c < pixelGrid.cols; c++) {
      const isActive = pixelGrid.active[r][c];
      const x = (areaX + c * pitch).toFixed(1);
      const y = (nameOriginY + r * pitch).toFixed(1);
      const roll = rand();
      const randLevel = roll < 0.38 ? 0 : roll < 0.65 ? 1 : roll < 0.84 ? 2 : roll < 0.94 ? 3 : 4;
      const delay = (c * 0.022 + r * 0.008).toFixed(3);

      if (isActive) {
        nameRects.push(
          `    <rect class="n-sq n-lvl-${randLevel}" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="${sqRx}" fill="${nameRestColor}"/>`
        );
      } else {
        nameRects.push(
          `    <rect class="b-sq b-lvl-${randLevel}" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="${sqRx}" fill="${p.squares[0]}"/>`
        );
      }
    }
  }

  const roleY = Math.max(304, nameOriginY + gridH + 52);
  const locY = roleY + 34;

  const extraCss = `
  @media (prefers-reduced-motion: no-preference) {
    .p-sq { animation: pPop 12s ease-out infinite both; transform-box: fill-box; transform-origin: center; }
    .b-sq { animation: bFade 12s ease-out infinite both; }
    .n-sq { animation: nLight 12s ease-out infinite both; transform-box: fill-box; transform-origin: center; }
    .h-meta { animation: metaIn 12s ease-out infinite both; }
    ${[0, 1, 2, 3, 4]
      .map(
        (lvl) => `
    .b-lvl-${lvl} { animation-name: bFade${lvl}; }
    .n-lvl-${lvl} { animation-name: nLight${lvl}; }
    @keyframes bFade${lvl} {
      0% { opacity: 0.25; fill: ${p.squares[lvl]}; }
      4% { opacity: 1; fill: ${p.squares[lvl]}; }
      14% { opacity: 1; fill: ${p.squares[lvl]}; }
      22% { opacity: 1; fill: ${p.squares[0]}; }
      80% { opacity: 1; fill: ${p.squares[0]}; }
      86% { opacity: 0.2; fill: ${p.squares[0]}; }
      100% { opacity: 0.25; fill: ${p.squares[lvl]}; }
    }
    @keyframes nLight${lvl} {
      0% { opacity: 0.25; fill: ${p.squares[lvl]}; transform: scale(0.8); }
      4% { opacity: 1; fill: ${p.squares[lvl]}; transform: scale(1); }
      13% { opacity: 1; fill: ${p.squares[lvl]}; transform: scale(1); }
      18% { opacity: 1; fill: ${peakColor}; transform: scale(1.1); }
      23% { opacity: 1; fill: ${nameRestColor}; transform: scale(1); }
      28% { opacity: 1; fill: ${shimmerColor}; transform: scale(1.05); }
      34% { opacity: 1; fill: ${nameRestColor}; transform: scale(1); }
      80% { opacity: 1; fill: ${nameRestColor}; transform: scale(1); }
      86% { opacity: 0.2; fill: ${nameRestColor}; transform: scale(0.8); }
      100% { opacity: 0.25; fill: ${p.squares[lvl]}; transform: scale(0.8); }
    }`
      )
      .join('\n')}
    @keyframes pPop {
      0% { opacity: 0; transform: scale(0.35); }
      5% { opacity: 1; transform: scale(1.08); }
      8% { opacity: 1; transform: scale(1); }
      80% { opacity: 1; transform: scale(1); }
      86% { opacity: 0; transform: scale(0.35); }
      100% { opacity: 0; transform: scale(0.35); }
    }
    @keyframes metaIn {
      0%, 14% { opacity: 0; transform: translateY(6px); }
      22%, 80% { opacity: 1; transform: translateY(0); }
      86%, 100% { opacity: 0; transform: translateY(4px); }
    }
  }`;

  const body = `${cardFrame(w, h, p)}
  <g id="portrait">
${portraitRects.join('\n')}
  </g>
  <g id="name-grid">
${nameRects.join('\n')}
  </g>
  <g class="h-meta">
    <text x="${areaX}" y="${roleY}" font-size="22" font-weight="700" fill="${p.text}">${escapeXml(config.role)}</text>
    <rect x="${areaX}" y="${locY - 11}" width="11" height="11" rx="2.5" fill="${fgColor}"/>
    <text x="${areaX + 20}" y="${locY}" font-size="15.5" font-weight="400" fill="${p.textSecondary}">${escapeXml(config.location)}</text>
  </g>`;

  return wrapSvg({
    width: w,
    height: h,
    label: `${config.headerName || config.username} GitHub profile header`,
    extraCss,
    body,
  });
}

/**
 * 2. ABOUT CARD (git log --graph)
 */
export async function renderAboutCard({ config, p }) {
  const items = config.about || [];
  const w = 1280;
  const rowPitch = 46;
  const startY = 86;
  const h = Math.max(220, startY + items.length * rowPitch + 24);

  const lineX = 56;
  const y1 = startY - 4;
  const yN = startY + Math.max(0, items.length - 1) * rowPitch - 4;
  const lineLen = Math.max(10, yN - y1);

  const rows = items.map((item, i) => {
    const cy = startY + i * rowPitch;
    const hash = shortHash(item.message);
    const delay = (0.12 + i * 0.2).toFixed(2);
    const isHead = i === 0;
    const hashX = 82;
    const headTag = '(HEAD -> main)';
    const msgX = isHead ? hashX + 7 * 8.6 + 12 + headTag.length * 8.6 + 10 : hashX + 7 * 8.6 + 14;
    const nodeFill = isHead ? p.squares[4] : p.squares[3];

    return `
  <g class="commit-row" style="animation-delay:${delay}s">
    <rect x="${lineX - 6}" y="${cy - 10}" width="12" height="12" rx="3" fill="${nodeFill}" stroke="${p.card}" stroke-width="2"/>
    <text x="${hashX}" y="${cy}" font-size="14" font-weight="400" fill="${p.textSecondary}">${hash}</text>
    ${isHead ? `<text x="${hashX + 7 * 8.6 + 14}" y="${cy}" font-size="14" font-weight="700" fill="${p.squares[3]}">${escapeXml(headTag)}</text>` : ''}
    <text x="${msgX}" y="${cy}" font-size="14.5" font-weight="400" fill="${p.text}">${escapeXml(item.message)}</text>
    <text x="${w - 40}" y="${cy}" font-size="13.5" font-weight="400" text-anchor="end" fill="${p.textSecondary}">${escapeXml(item.date)}</text>
  </g>`;
  });

  const extraCss = `
  .branch-line { stroke-dasharray: ${lineLen}; stroke-dashoffset: 0; }
  @media (prefers-reduced-motion: no-preference) {
    .branch-line { animation: drawBranch 12s ease-out infinite both; }
    .commit-row { animation: rowSlide 12s ease-out infinite both; }
    @keyframes drawBranch {
      0% { stroke-dashoffset: ${lineLen}; opacity: 0.4; }
      18% { stroke-dashoffset: 0; opacity: 1; }
      80% { stroke-dashoffset: 0; opacity: 1; }
      86%, 100% { stroke-dashoffset: ${lineLen}; opacity: 0; }
    }
    @keyframes rowSlide {
      0% { opacity: 0; transform: translateX(-8px); }
      7% { opacity: 1; transform: translateX(0); }
      80% { opacity: 1; transform: translateX(0); }
      86%, 100% { opacity: 0; transform: translateX(-6px); }
    }
  }`;

  const body = `${cardFrame(w, h, p)}
${sectionHeader('about', 'git log --graph', p)}
  <line class="branch-line" x1="${lineX}" y1="${y1}" x2="${lineX}" y2="${yN}" stroke="${p.squares[2]}" stroke-width="3" stroke-linecap="round"/>
${rows.join('\n')}`;

  return wrapSvg({
    width: w,
    height: h,
    label: 'About git log card',
    extraCss,
    body,
  });
}

/**
 * 3. STACK CARD (8 square tiles per row)
 */
export async function renderStackCard({ config, mode, p }) {
  const stack = (config.stack || []).slice(0, 16);
  const w = 1280;
  const cols = 8;
  const rowsCount = Math.max(1, Math.ceil(stack.length / cols));
  const marginX = 36;
  const gap = 16;
  const tileW = (w - marginX * 2 - gap * (cols - 1)) / cols; // 137
  const tileH = 124;
  const startY = 66;
  const h = startY + rowsCount * tileH + (rowsCount - 1) * gap + 28;

  const tiles = stack.map((tool, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const tx = marginX + col * (tileW + gap);
    const ty = startY + row * (tileH + gap);
    const cx = tx + tileW / 2;
    const delay = (idx * 0.08).toFixed(2);
    const iconSize = 42;
    const labelText = tool.length > 14 ? `${tool.slice(0, 13)}…` : tool;

    return `
  <g class="stack-tile" style="animation-delay:${delay}s">
    <rect x="${tx}" y="${ty}" width="${tileW}" height="${tileH}" rx="12" fill="${p.tile}" stroke="${p.border}" stroke-width="1.2"/>
    ${renderIcon(tool, mode, p, cx - iconSize / 2, ty + 24, iconSize)}
    <text x="${cx}" y="${ty + 98}" font-size="12.5" font-weight="400" text-anchor="middle" fill="${p.text}">${escapeXml(labelText)}</text>
  </g>`;
  });

  const extraCss = `
  @media (prefers-reduced-motion: no-preference) {
    .stack-tile {
      animation: tileFlip 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes tileFlip {
      0% { opacity: 0; transform: scaleX(0.04) scaleY(0.92); }
      6% { opacity: 1; transform: scaleX(1.04) scaleY(1); }
      9% { opacity: 1; transform: scaleX(1) scaleY(1); }
      80% { opacity: 1; transform: scaleX(1) scaleY(1); }
      86%, 100% { opacity: 0; transform: scaleX(0.04) scaleY(0.92); }
    }
  }`;

  const body = `${cardFrame(w, h, p)}
${sectionHeader('stack', `ls ~/stack | wc -l  ${stack.length}`, p)}
${tiles.join('\n')}`;

  return wrapSvg({
    width: w,
    height: h,
    label: 'Tech stack card',
    extraCss,
    body,
  });
}

/**
 * 4. STATS CARD (630 x 340, half width)
 */
export async function renderStatsCard({ data, p }) {
  const w = 630;
  const h = 340;
  const s = data.stats;

  const metrics = [
    { label: 'Commits', value: s.commits ?? 0 },
    { label: 'PRs', value: s.pullRequests ?? 0 },
    { label: 'Issues', value: s.issues ?? 0 },
    { label: 'Stars', value: s.stars ?? 0 },
    { label: 'Repos', value: s.repos ?? 0 },
  ];

  const maxVal = Math.max(800, ...metrics.map((m) => m.value));
  const maxBlocks = 8;
  const blockSize = 22;
  const blockGap = 4;
  const blockPitch = blockSize + blockGap;
  const baseY = 278;
  const startX = 95;
  const colSpacing = 110;

  const towers = metrics.map((m, ci) => {
    const cx = startX + ci * colSpacing;
    const bx = cx - blockSize / 2;
    const count =
      m.value <= 0
        ? 1
        : Math.max(
            1,
            Math.min(
              maxBlocks,
              Math.round((Math.log10(m.value + 1) / Math.log10(maxVal + 1)) * maxBlocks)
            )
          );

    const blocks = [];
    for (let b = 0; b < count; b++) {
      const by = baseY - (b + 1) * blockPitch + blockGap;
      const shadeIdx =
        m.value === 0
          ? 0
          : Math.min(4, 1 + Math.round((b / Math.max(1, count - 1)) * 3));
      const delay = (ci * 0.14 + b * 0.08).toFixed(2);
      blocks.push(
        `    <rect class="drop-sq" style="animation-delay:${delay}s" x="${bx}" y="${by}" width="${blockSize}" height="${blockSize}" rx="4" fill="${p.squares[shadeIdx]}"/>`
      );
    }

    const topY = baseY - count * blockPitch;
    const valDelay = (ci * 0.14 + count * 0.08 + 0.1).toFixed(2);

    return `
  <g>
${blocks.join('\n')}
    <text class="stat-val" style="animation-delay:${valDelay}s" x="${cx}" y="${topY - 8}" font-size="14.5" font-weight="700" text-anchor="middle" fill="${p.text}">${escapeXml(formatCompactNumber(m.value))}</text>
    <text x="${cx}" y="${baseY + 24}" font-size="13" font-weight="400" text-anchor="middle" fill="${p.textSecondary}">${escapeXml(m.label)}</text>
  </g>`;
  });

  const extraCss = `
  @media (prefers-reduced-motion: no-preference) {
    .drop-sq { animation: dropBlock 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    .stat-val { animation: valPop 12s ease-out infinite both; }
    @keyframes dropBlock {
      0% { opacity: 0; transform: translateY(-28px); }
      6% { opacity: 1; transform: translateY(2px); }
      9% { opacity: 1; transform: translateY(0); }
      80% { opacity: 1; transform: translateY(0); }
      86%, 100% { opacity: 0; transform: translateY(8px); }
    }
    @keyframes valPop {
      0% { opacity: 0; transform: translateY(-6px); }
      6%, 80% { opacity: 1; transform: translateY(0); }
      86%, 100% { opacity: 0; transform: translateY(4px); }
    }
  }`;

  const body = `${cardFrame(w, h, p)}
${sectionHeader('stats', 'gh api user/stats', p, { rightBadge: data.isSample ? 'Sample data' : null, width: w })}
  <line x1="42" y1="${baseY + 2}" x2="${w - 42}" y2="${baseY + 2}" stroke="${p.border}" stroke-width="1"/>
${towers.join('\n')}`;

  return wrapSvg({
    width: w,
    height: h,
    label: 'GitHub stats card',
    extraCss,
    body,
  });
}

/**
 * 5. LANGUAGES CARD (630 x 340, half width, 10x10 waffle = 1% each)
 */
export async function renderLanguagesCard({ data, p }) {
  const w = 630;
  const h = 340;
  const rawLangs = (data.languages || []).filter((l) => l.size > 0);
  const top = rawLangs.slice(0, 4);
  const restSize = rawLangs.slice(4).reduce((acc, l) => acc + l.size, 0);
  const grouped = restSize > 0 ? [...top, { name: 'Other', size: restSize }] : top;
  const buckets = allocatePercentages(grouped, 100);

  const paletteLangs = p.languages;
  const cellColors = [];
  buckets.forEach((b, idx) => {
    const color = paletteLangs[idx % paletteLangs.length];
    for (let k = 0; k < b.percent; k++) cellColors.push(color);
  });
  while (cellColors.length < 100) cellColors.push(p.squares[0]);

  const sq = 18;
  const gap = 4;
  const pitch = sq + gap;
  const gridX = 42;
  const gridY = 82;

  const cells = [];
  for (let i = 0; i < 100; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = gridX + col * pitch;
    const y = gridY + row * pitch;
    const delay = (i * 0.018).toFixed(3);
    cells.push(
      `    <rect class="w-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3.5" fill="${cellColors[i]}"/>`
    );
  }

  const legendX = 296;
  const legendStartY = 98;
  const legendPitch = 40;
  const legendRows = buckets.map((b, idx) => {
    const ly = legendStartY + idx * legendPitch;
    const color = paletteLangs[idx % paletteLangs.length];
    const delay = (0.15 + idx * 0.16).toFixed(2);
    return `
  <g class="legend-row" style="animation-delay:${delay}s">
    <rect x="${legendX}" y="${ly - 12}" width="14" height="14" rx="3.5" fill="${color}"/>
    <text x="${legendX + 24}" y="${ly}" font-size="14" font-weight="700" fill="${p.text}">${escapeXml(b.name)}</text>
    <text x="${w - 40}" y="${ly}" font-size="14" font-weight="400" text-anchor="end" fill="${p.textSecondary}">${b.percent}%</text>
    <line x1="${legendX}" y1="${ly + 14}" x2="${w - 40}" y2="${ly + 14}" stroke="${p.border}" stroke-width="1" opacity="0.6"/>
  </g>`;
  });

  const extraCss = `
  @media (prefers-reduced-motion: no-preference) {
    .w-sq {
      animation: wafflePop 12s ease-out infinite both;
      transform-box: fill-box;
      transform-origin: center;
    }
    .legend-row { animation: legIn 12s ease-out infinite both; }
    @keyframes wafflePop {
      0% { opacity: 0; transform: scale(0.35); }
      5% { opacity: 1; transform: scale(1.08); }
      8% { opacity: 1; transform: scale(1); }
      80% { opacity: 1; transform: scale(1); }
      86%, 100% { opacity: 0; transform: scale(0.35); }
    }
    @keyframes legIn {
      0% { opacity: 0; transform: translateX(8px); }
      7%, 80% { opacity: 1; transform: translateX(0); }
      86%, 100% { opacity: 0; transform: translateX(6px); }
    }
  }`;

  const body = `${cardFrame(w, h, p)}
${sectionHeader('languages', '10x10 waffle (1% / square)', p, { rightBadge: data.isSample ? 'Sample data' : null, width: w })}
  <g>
${cells.join('\n')}
  </g>
${legendRows.join('\n')}`;

  return wrapSvg({
    width: w,
    height: h,
    label: 'Programming languages card',
    extraCss,
    body,
  });
}

/**
 * 6. STREAK CARD (1280 x 320, full width)
 */
export async function renderStreakCard({ data, mode, p }) {
  const w = 1280;
  const h = 320;
  const cal = data.calendar;
  const weeks = cal.weeks.slice(-53);

  const sq = 13;
  const gap = 3;
  const pitch = sq + gap; // 16
  const gridX = 40;
  const gridY = 104;

  const lsStart = cal.longestStreak?.startDate;
  const lsEnd = cal.longestStreak?.endDate;
  const isStreakDay = (iso) => lsStart && lsEnd && iso >= lsStart && iso <= lsEnd;

  // Month labels
  const monthLabels = [];
  let prevMonth = '';
  weeks.forEach((week, wi) => {
    const firstValid = week.find((d) => d.date);
    if (!firstValid) return;
    const m = new Date(`${firstValid.date}T00:00:00Z`).toLocaleDateString('en-US', {
      month: 'short',
      timeZone: 'UTC',
    });
    if (m !== prevMonth && wi < weeks.length - 1) {
      prevMonth = m;
      monthLabels.push(
        `  <text x="${gridX + wi * pitch}" y="${gridY - 12}" font-size="11.5" font-weight="400" fill="${p.textSecondary}">${m}</text>`
      );
    }
  });

  // Track day index within longest streak so they light up one day at a time
  let streakIndex = 0;
  const squares = [];
  const streakRings = [];
  const peakColor = mode === 'dark' ? '#FF5A5E' : '#9A0B10';
  const streakHighlightStroke = mode === 'dark' ? '#FBF3EC' : '#1E0B0C';

  weeks.forEach((week, wi) => {
    week.forEach((day, di) => {
      const x = gridX + wi * pitch;
      const y = gridY + di * pitch;
      const fill = p.squares[Math.min(4, Math.max(0, day.level || 0))];
      const baseDelay = (wi * 0.02 + di * 0.012).toFixed(3);
      squares.push(
        `    <rect class="c-sq" style="animation-delay:${baseDelay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${fill}"/>`
      );

      if (isStreakDay(day.date)) {
        const sDelay = (1.35 + streakIndex * 0.075).toFixed(3);
        streakIndex += 1;
        streakRings.push(
          `    <rect class="s-ring" style="animation-delay:${sDelay}s" x="${x - 0.5}" y="${y - 0.5}" width="${sq + 1}" height="${sq + 1}" rx="3" fill="${peakColor}" stroke="${streakHighlightStroke}" stroke-width="1.3"/>`
        );
      }
    });
  });

  // Less -> More legend under graph
  const legY = gridY + 7 * pitch + 16;
  const legX = gridX + 686;
  const legendSwatches = p.squares
    .map((c, idx) => `<rect x="${legX + 38 + idx * 17}" y="${legY - 10}" width="12" height="12" rx="2.5" fill="${c}"/>`)
    .join('');

  // Right-side summary metrics
  const panelX = 924;
  const panelW = w - panelX - 36;
  const totalRange = formatDateRange(cal.startDate, cal.endDate);
  const curDays = `${cal.currentStreak?.count ?? 0} day${cal.currentStreak?.count === 1 ? '' : 's'}`;
  const curRange = formatDateRange(cal.currentStreak?.startDate, cal.currentStreak?.endDate);
  const longDays = `${cal.longestStreak?.count ?? 0} day${cal.longestStreak?.count === 1 ? '' : 's'}`;
  const longRange = formatDateRange(cal.longestStreak?.startDate, cal.longestStreak?.endDate);

  const statsBlocks = [
    {
      title: 'Total contributions',
      value: formatCompactNumber(cal.totalContributions ?? 0),
      sub: totalRange,
      accent: false,
      y: 78,
    },
    {
      title: 'Current streak',
      value: curDays,
      sub: curRange,
      accent: false,
      y: 152,
    },
    {
      title: 'Longest streak',
      value: longDays,
      sub: longRange,
      accent: true,
      y: 226,
    },
  ];

  const rightPanel = statsBlocks
    .map(
      (b, idx) => `
  <g class="s-stat" style="animation-delay:${(0.2 + idx * 0.16).toFixed(2)}s">
    <rect x="${panelX}" y="${b.y}" width="${panelW}" height="62" rx="10" fill="${p.tile}" stroke="${b.accent ? p.squares[3] : p.border}" stroke-width="${b.accent ? '1.4' : '1'}"/>
    <text x="${panelX + 16}" y="${b.y + 24}" font-size="12" font-weight="400" fill="${p.textSecondary}">${escapeXml(b.title)}</text>
    <text x="${panelX + 16}" y="${b.y + 48}" font-size="20" font-weight="700" fill="${b.accent ? p.squares[mode === 'dark' ? 4 : 3] : p.text}">${escapeXml(b.value)}</text>
    <text x="${panelX + panelW - 14}" y="${b.y + 47}" font-size="11.5" font-weight="400" text-anchor="end" fill="${p.textSecondary}">${escapeXml(b.sub)}</text>
  </g>`
    )
    .join('\n');

  const extraCss = `
  @media (prefers-reduced-motion: no-preference) {
    .c-sq { animation: calPop 12s ease-out infinite both; transform-box: fill-box; transform-origin: center; }
    .s-ring { animation: streakDay 12s ease-out infinite both; transform-box: fill-box; transform-origin: center; }
    .s-stat { animation: statSlide 12s ease-out infinite both; }
    @keyframes calPop {
      0% { opacity: 0; transform: scale(0.4); }
      5% { opacity: 1; transform: scale(1.06); }
      8% { opacity: 1; transform: scale(1); }
      80% { opacity: 1; transform: scale(1); }
      86%, 100% { opacity: 0; transform: scale(0.4); }
    }
    @keyframes streakDay {
      0% { opacity: 0; transform: scale(0.4); }
      4% { opacity: 1; transform: scale(1.22); }
      8% { opacity: 1; transform: scale(1); }
      76% { opacity: 1; transform: scale(1); }
      82%, 100% { opacity: 0; transform: scale(0.5); }
    }
    @keyframes statSlide {
      0% { opacity: 0; transform: translateX(10px); }
      8%, 80% { opacity: 1; transform: translateX(0); }
      86%, 100% { opacity: 0; transform: translateX(6px); }
    }
  }`;

  const body = `${cardFrame(w, h, p)}
${sectionHeader('streak', '52-week contribution graph', p, { rightBadge: data.isSample ? 'Sample data' : null, width: w })}
${monthLabels.join('\n')}
  <g>
${squares.join('\n')}
${streakRings.join('\n')}
  </g>
  <text x="${legX}" y="${legY}" font-size="11" fill="${p.textSecondary}">Less</text>
  ${legendSwatches}
  <text x="${legX + 38 + 5 * 17 + 6}" y="${legY}" font-size="11" fill="${p.textSecondary}">More</text>
  <line x1="904" y1="68" x2="904" y2="290" stroke="${p.border}" stroke-width="1"/>
${rightPanel}`;

  return wrapSvg({
    width: w,
    height: h,
    label: 'Contribution streak card',
    extraCss,
    body,
  });
}

/**
 * 7a. PROJECTS HEADING CARD (1280 x 68)
 */
export async function renderProjectsHeaderCard({ config, p }) {
  const w = 1280;
  const h = 68;
  const count = (config.projects || []).length;
  const dots = [1, 2, 3, 4]
    .map(
      (lvl, idx) =>
        `<rect class="ph-sq" style="animation-delay:${(idx * 0.12).toFixed(2)}s" x="${w - 110 + idx * 18}" y="27" width="12" height="12" rx="3" fill="${p.squares[lvl]}"/>`
    )
    .join('\n  ');

  const extraCss = `
  @media (prefers-reduced-motion: no-preference) {
    .ph-sq { animation: phPop 12s ease-out infinite both; transform-box: fill-box; transform-origin: center; }
    @keyframes phPop {
      0% { opacity: 0; transform: scale(0.4); }
      6%, 80% { opacity: 1; transform: scale(1); }
      86%, 100% { opacity: 0; transform: scale(0.4); }
    }
  }`;

  const body = `${cardFrame(w, h, p)}
${sectionHeader('projects', `ls ~/repos | head -${count}`, p)}
  ${dots}`;

  return wrapSvg({
    width: w,
    height: h,
    label: 'Projects section header',
    extraCss,
    body,
  });
}

/**
 * 7b. PROJECT CARD (630 x 216, half width)
 */
export async function renderProjectCard({ project, index, p }) {
  const w = 630;
  const h = 216;
  const descLines = wrapText(project.description, 56, 2);
  const langColor = LANGUAGE_COLORS[project.language] || p.squares[3];
  const tags = (project.tags || []).slice(0, 3);

  // Build right-aligned tag pills
  let tagCursor = w - 30;
  const tagNodes = [];
  for (let i = tags.length - 1; i >= 0; i--) {
    const tag = tags[i];
    const pw = Math.round(tag.length * 7.6 + 22);
    tagCursor -= pw;
    const delay = (0.28 + index * 0.08 + i * 0.08).toFixed(2);
    tagNodes.unshift(
      `  <g class="proj-in" style="animation-delay:${delay}s">
    <rect x="${tagCursor}" y="158" width="${pw}" height="26" rx="6" fill="${p.tile}" stroke="${p.border}" stroke-width="1"/>
    <text x="${tagCursor + pw / 2}" y="175" font-size="11.5" font-weight="400" text-anchor="middle" fill="${p.textSecondary}">${escapeXml(tag)}</text>
  </g>`
    );
    tagCursor -= 8;
  }

  const baseDelay = (index * 0.12).toFixed(2);
  const extraCss = `
  @media (prefers-reduced-motion: no-preference) {
    .proj-sq { animation: projSq 12s ease-out infinite both; transform-box: fill-box; transform-origin: center; }
    .proj-in { animation: projFade 12s ease-out infinite both; }
    @keyframes projSq {
      0% { opacity: 0; transform: scale(0.3); }
      6% { opacity: 1; transform: scale(1.1); }
      9%, 80% { opacity: 1; transform: scale(1); }
      86%, 100% { opacity: 0; transform: scale(0.3); }
    }
    @keyframes projFade {
      0% { opacity: 0; transform: translateY(6px); }
      8%, 80% { opacity: 1; transform: translateY(0); }
      86%, 100% { opacity: 0; transform: translateY(4px); }
    }
  }`;

  const body = `${cardFrame(w, h, p)}
  <rect class="proj-sq" style="animation-delay:${baseDelay}s" x="30" y="30" width="14" height="14" rx="3" fill="${p.squares[3]}"/>
  <text class="proj-in" style="animation-delay:${baseDelay}s" x="54" y="42" font-size="18" font-weight="700" fill="${p.text}">${escapeXml(project.name)}</text>
  <text class="proj-in" style="animation-delay:${baseDelay}s" x="${w - 30}" y="42" font-size="16" font-weight="700" text-anchor="end" fill="${p.textSecondary}">-&gt;</text>
  <g class="proj-in" style="animation-delay:${(Number(baseDelay) + 0.12).toFixed(2)}s">
    <text x="30" y="84" font-size="14" font-weight="400" fill="${p.textSecondary}">${escapeXml(descLines[0] || '')}</text>
    ${descLines[1] ? `<text x="30" y="108" font-size="14" font-weight="400" fill="${p.textSecondary}">${escapeXml(descLines[1])}</text>` : ''}
  </g>
  <line x1="30" y1="142" x2="${w - 30}" y2="142" stroke="${p.border}" stroke-width="1" opacity="0.7"/>
  <g class="proj-in" style="animation-delay:${(Number(baseDelay) + 0.2).toFixed(2)}s">
    <rect x="30" y="165" width="11" height="11" rx="2.5" fill="${langColor}"/>
    <text x="49" y="175" font-size="13" font-weight="700" fill="${p.text}">${escapeXml(project.language || 'Code')}</text>
  </g>
${tagNodes.join('\n')}`;

  return wrapSvg({
    width: w,
    height: h,
    label: `${project.name} repository card`,
    extraCss,
    body,
  });
}

/**
 * 8. LINK BUTTON CARD (302 x 84, quarter width)
 */
export async function renderLinkCard({ link, index, mode, p }) {
  const w = 302;
  const h = 84;
  const delay = (index * 0.12).toFixed(2);
  const handle = link.handle || link.url.replace(/^mailto:/, '').replace(/^https?:\/\/(www\.)?/, '');
  const shortHandle = handle.length > 26 ? `${handle.slice(0, 25)}…` : handle;
  const handleFontSize = shortHandle.length > 21 ? '10.5' : '11.5';

  const extraCss = `
  @media (prefers-reduced-motion: no-preference) {
    .lnk-sq { animation: lnkPop 12s ease-out infinite both; transform-box: fill-box; transform-origin: center; }
    .lnk-txt { animation: lnkIn 12s ease-out infinite both; }
    @keyframes lnkPop {
      0% { opacity: 0; transform: scale(0.5); }
      7% { opacity: 1; transform: scale(1.06); }
      10%, 80% { opacity: 1; transform: scale(1); }
      86%, 100% { opacity: 0; transform: scale(0.5); }
    }
    @keyframes lnkIn {
      0% { opacity: 0; transform: translateX(6px); }
      8%, 80% { opacity: 1; transform: translateX(0); }
      86%, 100% { opacity: 0; transform: translateX(4px); }
    }
  }`;

  const body = `${cardFrame(w, h, p)}
  <g class="lnk-sq" style="animation-delay:${delay}s">
    <rect x="16" y="16" width="52" height="52" rx="10" fill="${p.tile}" stroke="${p.border}" stroke-width="1.2"/>
    ${renderIcon(link.icon || link.label, mode, p, 29, 29, 26)}
  </g>
  <g class="lnk-txt" style="animation-delay:${(Number(delay) + 0.1).toFixed(2)}s">
    <text x="82" y="38" font-size="15.5" font-weight="700" fill="${p.text}">${escapeXml(link.label)}</text>
    <text x="82" y="58" font-size="${handleFontSize}" font-weight="400" fill="${p.textSecondary}">${escapeXml(shortHandle)}</text>
  </g>
  <rect class="lnk-sq" style="animation-delay:${delay}s" x="${w - 26}" y="18" width="8" height="8" rx="2" fill="${p.squares[3]}"/>`;

  return wrapSvg({
    width: w,
    height: h,
    label: `${link.label} link button`,
    extraCss,
    body,
  });
}

/**
 * 9. FOOTER CARD (1280 x 84, full width)
 */
export async function renderFooterCard({ p }) {
  const w = 1280;
  const h = 84;
  const barCount = 34;
  const barSq = 13;
  const barGap = 5;
  const barPitch = barSq + barGap;
  const barX = 324;
  const barY = 35;

  const barSquares = [];
  for (let i = 0; i < barCount; i++) {
    const x = barX + i * barPitch;
    const delay = (0.15 + i * 0.045).toFixed(3);
    const fill = i === barCount - 1 ? p.squares[4] : i > barCount - 8 ? p.squares[3] : p.squares[2];
    barSquares.push(
      `    <rect x="${x}" y="${barY}" width="${barSq}" height="${barSq}" rx="3" fill="${p.squares[0]}"/>`
    );
    barSquares.push(
      `    <rect class="f-sq" style="animation-delay:${delay}s" x="${x}" y="${barY}" width="${barSq}" height="${barSq}" rx="3" fill="${fill}"/>`
    );
  }

  const extraCss = `
  @media (prefers-reduced-motion: no-preference) {
    .f-sq { animation: fBar 12s ease-out infinite both; transform-box: fill-box; transform-origin: center; }
    .f-done { animation: fStatus 12s ease-out infinite both; }
    @keyframes fBar {
      0% { opacity: 0; transform: scale(0.4); }
      5% { opacity: 1; transform: scale(1.08); }
      8%, 80% { opacity: 1; transform: scale(1); }
      86%, 100% { opacity: 0; transform: scale(0.4); }
    }
    @keyframes fStatus {
      0%, 14% { opacity: 0; transform: translateX(8px); }
      20%, 80% { opacity: 1; transform: translateX(0); }
      86%, 100% { opacity: 0; transform: translateX(4px); }
    }
  }`;

  const body = `${cardFrame(w, h, p)}
  <rect x="34" y="37" width="10" height="10" rx="2.5" fill="${p.squares[3]}"/>
  <text x="54" y="47" font-size="14.5" font-weight="700" fill="${p.squares[3]}">$</text>
  <text x="72" y="47" font-size="14.5" font-weight="700" fill="${p.text}">git push origin main</text>
  <g>
${barSquares.join('\n')}
  </g>
  <g class="f-done">
    <rect x="${w - 224}" y="36" width="11" height="11" rx="2.5" fill="${p.squares[4]}"/>
    <text x="${w - 36}" y="47" font-size="14" font-weight="400" text-anchor="end" fill="${p.textSecondary}">Everything up-to-date</text>
  </g>`;

  return wrapSvg({
    width: w,
    height: h,
    label: 'Footer git push progress card',
    extraCss,
    body,
  });
}
