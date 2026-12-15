import * as simpleIcons from 'simple-icons';
import { hexLuminance } from './utils.mjs';

const TITLE_MAP = new Map();
const SLUG_MAP = new Map();

for (const icon of Object.values(simpleIcons)) {
  if (icon && typeof icon === 'object' && icon.title && icon.path) {
    TITLE_MAP.set(icon.title.toLowerCase(), icon);
    SLUG_MAP.set(icon.slug.toLowerCase(), icon);
  }
}

const ALIASES = {
  'node': 'nodedotjs',
  'nodejs': 'nodedotjs',
  'node.js': 'nodedotjs',
  'next': 'nextdotjs',
  'nextjs': 'nextdotjs',
  'next.js': 'nextdotjs',
  'tailwind': 'tailwindcss',
  'tailwind css': 'tailwindcss',
  'ts': 'typescript',
  'js': 'javascript',
  'c++': 'cplusplus',
  'react native': 'react',
  'github': 'github',
  'instagram': 'instagram',
  'x': 'x',
  'twitter': 'x',
  'youtube': 'youtube',
  'docker': 'docker',
  'postgres': 'postgresql',
  'postgresql': 'postgresql',
  'mongo': 'mongodb',
  'mongodb': 'mongodb',
};

const CUSTOM_ICONS = {
  'c#': {
    color: '#9B4F96',
    render: (color) => `
      <polygon points="12,2 20.66,7 20.66,17 12,22 3.34,17 3.34,7" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M12.2 8.8a3.6 3.6 0 1 0 0 6.4" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
      <path d="M15.3 9.5v5M17.7 9.5v5M14.2 11h4.6M14.2 13h4.6" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>
    `,
  },
  csharp: 'c#',
  java: {
    color: '#F89820',
    render: (color) => `
      <path d="M6 12h9v4a4 4 0 0 1-4 4h-1a4 4 0 0 1-4-4v-4z" fill="none" stroke="${color}" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M15 13h2a2 2 0 0 1 0 4h-2" fill="none" stroke="${color}" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M5 21h11" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M9 8c0-1.5 1.5-2 1.5-3.5M12.5 8c0-1.5 1.5-2 1.5-3.5" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round"/>
    `,
  },
  linkedin: {
    color: '#0A66C2',
    render: (color) => `
      <rect x="2.5" y="2.5" width="19" height="19" rx="3.5" fill="none" stroke="${color}" stroke-width="1.9"/>
      <circle cx="7.5" cy="8" r="1.2" fill="${color}"/>
      <path d="M7.5 11v6M11.5 17v-6M11.5 13a2.5 2.5 0 0 1 5 0v4" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
  },
  mail: {
    color: '#E1141A',
    render: (color) => `
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" fill="none" stroke="${color}" stroke-width="1.9"/>
      <path d="M3.5 6l8.5 6.5L20.5 6" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    `,
  },
  email: 'mail',
  globe: {
    color: '#E1141A',
    render: (color) => `
      <circle cx="12" cy="12" r="9.2" fill="none" stroke="${color}" stroke-width="1.85"/>
      <ellipse cx="12" cy="12" rx="4.2" ry="9.2" fill="none" stroke="${color}" stroke-width="1.6"/>
      <path d="M3.2 12h17.6M4.8 7.5h14.4M4.8 16.5h14.4" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>
    `,
  },
  portfolio: 'globe',
  website: 'globe',
};

function contrastColor(rawHex, mode, fallbackColor) {
  if (!rawHex) return fallbackColor;
  const hex = `#${rawHex.replace(/^#/, '')}`;
  const lum = hexLuminance(hex);
  if (mode === 'dark' && lum < 0.1) return '#FBF3EC';
  if (mode === 'light' && lum > 0.88) return '#1E0B0C';
  return hex;
}

/**
 * Returns an SVG <g> centered in a 24x24 viewBox scaled/positioned at (x, y) with side length `size`.
 */
export function renderIcon(name, mode, palette, x, y, size) {
  const key = String(name || '').trim().toLowerCase();
  const scale = size / 24;

  // 1. Custom line icons when simple-icons doesn't carry the mark (C#, Java, LinkedIn, Email, Globe)
  let custom = CUSTOM_ICONS[key];
  if (typeof custom === 'string') custom = CUSTOM_ICONS[custom];
  if (custom) {
    const color =
      key === 'mail' || key === 'email' || key === 'globe' || key === 'portfolio' || key === 'website'
        ? palette.squares[3]
        : contrastColor(custom.color, mode, palette.text);
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">${custom.render(color)}</g>`;
  }

  // 2. Look up in simple-icons
  const alias = ALIASES[key] || key.replace(/\s+/g, '');
  const si = TITLE_MAP.get(key) || SLUG_MAP.get(alias) || SLUG_MAP.get(key);
  if (si) {
    const fill = contrastColor(si.hex, mode, palette.text);
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${si.path}" fill="${fill}"/></g>`;
  }

  // 3. Clean generic line-icon fallback (< />)
  const fallbackStroke = palette.squares[3];
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">
    <path d="M8.5 7.5L3.5 12l5 4.5M15.5 7.5l5 4.5-5 4.5M13.5 5.5l-3 13" fill="none" stroke="${fallbackStroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;
}
