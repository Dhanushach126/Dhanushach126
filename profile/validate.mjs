import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, 'cards');

function validateXmlBalance(xml) {
  const stripped = xml
    .replace(/<\?xml[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '<style></style>');

  // Verify no unescaped ampersands outside valid entities
  const badAmp = stripped.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, '');
  if (badAmp.includes('&')) {
    throw new Error('Unescaped "&" character found in SVG XML.');
  }

  const stack = [];
  const tagRe = /<\/?([a-zA-Z_][\w:.-]*)(?:\s[^<>]*?)?\s*(\/?)>/g;
  let match;
  while ((match = tagRe.exec(stripped)) !== null) {
    const full = match[0];
    const tag = match[1];
    const selfClosing = match[2] === '/';
    if (full.startsWith('</')) {
      const top = stack.pop();
      if (top !== tag) {
        throw new Error(`Mismatched closing tag </${tag}> (expected </${top || 'none'}>).`);
      }
    } else if (!selfClosing) {
      stack.push(tag);
    }
  }
  if (stack.length > 0) {
    throw new Error(`Unclosed XML tags: ${stack.join(', ')}`);
  }
}

async function main() {
  const files = fs
    .readdirSync(CARDS_DIR)
    .filter((f) => f.endsWith('.svg'))
    .sort();

  if (files.length === 0) {
    throw new Error('No SVG files found in profile/cards/. Run profile/render.mjs first.');
  }

  const failures = [];
  for (const file of files) {
    const full = path.join(CARDS_DIR, file);
    const svg = fs.readFileSync(full, 'utf8');
    try {
      if (!svg.includes('<svg ') || !svg.includes('xmlns="http://www.w3.org/2000/svg"')) {
        throw new Error('Missing root <svg> element or xmlns.');
      }
      if (/<script[\s>]/i.test(svg) || /\son[a-z]+\s*=/i.test(svg)) {
        throw new Error('JavaScript or inline event handlers are forbidden inside GitHub README SVGs.');
      }
      const svgWithoutXmlns = svg.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
      if (/https?:\/\//i.test(svgWithoutXmlns)) {
        throw new Error('External HTTP(S) reference found inside SVG.');
      }
      if (!svg.includes('prefers-reduced-motion: reduce')) {
        throw new Error('Missing prefers-reduced-motion: reduce media query.');
      }
      if (!svg.includes('@keyframes')) {
        throw new Error('Missing CSS @keyframes animation.');
      }
      if (svg.includes('<text') && !svg.includes('data:font/woff2;base64,')) {
        throw new Error('Missing embedded base64 JetBrains Mono font.');
      }
      validateXmlBalance(svg);

      // Rasterize first pixel buffer via sharp/librsvg to confirm valid SVG rendering
      const meta = await sharp(Buffer.from(svg)).metadata();
      if (!meta.width || !meta.height) {
        throw new Error('Sharp failed to read SVG dimensions.');
      }
    } catch (err) {
      failures.push(`${file}: ${err.message}`);
    }
  }

  if (failures.length > 0) {
    console.error('SVG validation failed:\n' + failures.join('\n'));
    process.exit(1);
  }
  console.log(`Validated ${files.length} SVG cards in profile/cards/ — all passed.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
