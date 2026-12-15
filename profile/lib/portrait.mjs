import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const GRID = 40;

function resolveAvatarPath(rootDir, configuredPath) {
  const candidates = [
    configuredPath,
    'profile/avatar.jpg',
    'profile/avatar.jpeg',
    'profile/avatar.png',
    'profile/avatar.webp',
  ].filter(Boolean);

  for (const rel of candidates) {
    const full = path.isAbsolute(rel) ? rel : path.join(rootDir, rel);
    if (fs.existsSync(full)) return full;
  }
  return null;
}

/**
 * Reads the avatar photo, crops tightly to the face, separates plain background
 * (works on both light studio backdrops and dark uniform backdrops), and maps
 * foreground luminance to levels 1..7 (with 0 representing empty background).
 */
export async function buildPortraitMatrix(rootDir, config) {
  const avatarPath = resolveAvatarPath(rootDir, config.avatar);
  if (!avatarPath) {
    // Graceful empty fallback if user temporarily deletes photo
    return Array.from({ length: GRID }, () => Array(GRID).fill(0));
  }

  const meta = await sharp(avatarPath).metadata();
  const imgW = meta.width || 640;
  const imgH = meta.height || 640;

  const cropCfg = config.avatarCrop || {};
  const leftFrac = cropCfg.left ?? 0.14;
  const topFrac = cropCfg.top ?? 0.03;
  const rightFrac = cropCfg.right ?? 0.86;
  const bottomFrac = cropCfg.bottom ?? 0.66;

  let left = Math.max(0, Math.round(imgW * leftFrac));
  let top = Math.max(0, Math.round(imgH * topFrac));
  let width = Math.min(imgW - left, Math.round(imgW * (rightFrac - leftFrac)));
  let height = Math.min(imgH - top, Math.round(imgH * (bottomFrac - topFrac)));

  // Enforce square extract centered inside requested box
  const side = Math.min(width, height);
  left = Math.max(0, Math.min(imgW - side, left + Math.floor((width - side) / 2)));
  top = Math.max(0, Math.min(imgH - side, top + Math.floor((height - side) / 2)));

  const { data } = await sharp(avatarPath)
    .extract({ left, top, width: side, height: side })
    .resize(GRID, GRID, { fit: 'fill', kernel: 'lanczos3' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const px = (x, y) => {
    const i = (y * GRID + x) * 3;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    return { r, g, b, lum, chroma };
  };

  // Sample top-left and top-right corners to identify backdrop characteristics
  const corners = [];
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 4; x++) {
      corners.push(px(x, y));
      corners.push(px(GRID - 1 - x, y));
    }
  }
  const avgBgLum = corners.reduce((a, p) => a + p.lum, 0) / corners.length;
  const avgBgChroma = corners.reduce((a, p) => a + p.chroma, 0) / corners.length;
  const isLightBg = avgBgLum > 165;
  const isNeutralBg = avgBgChroma < 16;

  const isBg = new Uint8Array(GRID * GRID);
  const removeBg = cropCfg.removeBackground !== false;

  if (removeBg) {
    const queue = [];
    const matchesBg = (p, neighbor = null) => {
      if (isLightBg) {
        const distFromBg = Math.abs(p.lum - avgBgLum);
        const stepOk = neighbor ? Math.abs(p.lum - neighbor.lum) < 28 : true;
        return p.lum > 160 && p.chroma < 28 && distFromBg < 75 && stepOk;
      }
      // Uniform dark/mid studio backdrop: low chroma and stays away from deep hair (<38) and skin
      const stepOk = neighbor ? Math.abs(p.lum - neighbor.lum) < 22 : true;
      return (!isNeutralBg || p.chroma < 14) && p.lum >= 38 && p.lum <= 115 && stepOk;
    };

    const seed = (x, y) => {
      const p = px(x, y);
      if (matchesBg(p)) {
        const idx = y * GRID + x;
        if (!isBg[idx]) {
          isBg[idx] = 1;
          queue.push([x, y]);
        }
      }
    };

    for (let x = 0; x < GRID; x++) seed(x, 0);
    for (let y = 0; y < GRID - 2; y++) {
      seed(0, y);
      seed(GRID - 1, y);
    }

    while (queue.length > 0) {
      const [x, y] = queue.shift();
      const cur = px(x, y);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) continue;
        const idx = ny * GRID + nx;
        if (isBg[idx]) continue;
        const np = px(nx, ny);
        if (matchesBg(np, cur)) {
          isBg[idx] = 1;
          queue.push([nx, ny]);
        }
      }
    }

    // Remove isolated 1-pixel or 2-pixel floating background speckles near edges
    for (let y = 1; y < GRID - 1; y++) {
      for (let x = 1; x < GRID - 1; x++) {
        const idx = y * GRID + x;
        if (isBg[idx]) continue;
        let bgNeighbors = 0;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          if (isBg[(y + dy) * GRID + (x + dx)]) bgNeighbors += 1;
        }
        if (bgNeighbors >= 3) isBg[idx] = 1;
      }
    }
  }

  // Normalize foreground luminance into 7 levels (1 = darkest, 7 = brightest)
  const fgLums = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!isBg[y * GRID + x]) {
        fgLums.push(px(x, y).lum);
      }
    }
  }
  fgLums.sort((a, b) => a - b);
  const minL = fgLums[Math.floor(fgLums.length * 0.03)] ?? 0;
  const maxL = fgLums[Math.floor(fgLums.length * 0.98)] ?? 255;
  const span = Math.max(1, maxL - minL);

  const matrix = [];
  for (let y = 0; y < GRID; y++) {
    const row = [];
    for (let x = 0; x < GRID; x++) {
      if (isBg[y * GRID + x]) {
        row.push(0);
        continue;
      }
      const norm = Math.max(0, Math.min(1, (px(x, y).lum - minL) / span));
      // 1..7 where 1 is darkest (hair/eyes) and 7 is brightest highlight (nose/cheek/forehead)
      const level = 1 + Math.min(6, Math.floor(norm * 7));
      row.push(level);
    }
    matrix.push(row);
  }
  return matrix;
}
