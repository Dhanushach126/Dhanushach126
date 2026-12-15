import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const fontDir = path.join(path.dirname(require.resolve('@fontsource/jetbrains-mono/package.json')), 'files');

const FONT_400 = fs.readFileSync(path.join(fontDir, 'jetbrains-mono-latin-400-normal.woff2'));
const FONT_700 = fs.readFileSync(path.join(fontDir, 'jetbrains-mono-latin-700-normal.woff2'));

const subsetCache = new Map();

async function getSubsetBase64(weight, chars) {
  const unique = [...new Set([...chars])].sort().join('');
  if (!unique) return null;
  const key = `${weight}:${unique}`;
  if (subsetCache.has(key)) return subsetCache.get(key);

  const src = weight === 700 ? FONT_700 : FONT_400;
  const buf = await subsetFont(src, unique, { targetFormat: 'woff2' });
  const b64 = buf.toString('base64');
  subsetCache.set(key, b64);
  return b64;
}

/**
 * Extracts text content rendered inside an SVG fragment and builds embedded
 * subsetted @font-face declarations for JetBrains Mono 400 and 700.
 */
export async function buildEmbeddedFontCss(svgBody) {
  // Strip tags and decode common XML entities so subset-font receives exact glyphs.
  const textOnly = svgBody
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

  const chars = [...new Set(textOnly.replace(/\s+/g, ' '))].join('');
  if (!chars.trim()) return '';

  const [b64Regular, b64Bold] = await Promise.all([
    getSubsetBase64(400, chars),
    getSubsetBase64(700, chars),
  ]);

  const rules = [];
  if (b64Regular) {
    rules.push(
      `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 400; src: url(data:font/woff2;base64,${b64Regular}) format('woff2'); }`
    );
  }
  if (b64Bold) {
    rules.push(
      `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 700; src: url(data:font/woff2;base64,${b64Bold}) format('woff2'); }`
    );
  }
  return rules.join('\n');
}
