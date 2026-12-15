import crypto from 'node:crypto';

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function shortHash(text) {
  return crypto.createHash('sha256').update(String(text)).digest('hex').slice(0, 7);
}

export function seededRandom(seedStr) {
  const hash = crypto.createHash('sha256').update(String(seedStr)).digest();
  let state = hash.readUInt32LE(0) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 100000) / 100000;
  };
}

export function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) {
        break;
      }
      current = word.length > maxChars ? word.slice(0, maxChars - 1) + '…' : word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    if (!last.endsWith('…')) {
      lines[maxLines - 1] =
        last.length >= maxChars ? last.slice(0, maxChars - 1) + '…' : last + '…';
    }
  }
  return lines;
}

export function allocatePercentages(items, totalSquares = 100) {
  const total = items.reduce((acc, item) => acc + item.size, 0);
  if (total <= 0) return [];

  const exact = items.map((item) => {
    const raw = (item.size / total) * totalSquares;
    return {
      ...item,
      floor: Math.floor(raw),
      remainder: raw - Math.floor(raw),
    };
  });

  let used = exact.reduce((acc, item) => acc + item.floor, 0);
  const byRemainder = [...exact].sort((a, b) => b.remainder - a.remainder);

  let idx = 0;
  while (used < totalSquares && byRemainder.length > 0) {
    byRemainder[idx % byRemainder.length].floor += 1;
    used += 1;
    idx += 1;
  }

  return exact.map((item) => ({
    name: item.name,
    size: item.size,
    percent: item.floor,
  }));
}

export function formatCompactNumber(num) {
  const n = Number(num) || 0;
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return n.toLocaleString('en-US');
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateRange(startIso, endIso) {
  if (!startIso || !endIso) return 'No active streak';
  const s = new Date(`${startIso}T00:00:00Z`);
  const e = new Date(`${endIso}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return '';
  const fmt = (d, withYear) =>
    d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      ...(withYear ? { year: 'numeric' } : {}),
      timeZone: 'UTC',
    });
  if (startIso === endIso) return fmt(s, true);
  const sameYear = s.getUTCFullYear() === e.getUTCFullYear();
  return `${fmt(s, !sameYear)} – ${fmt(e, true)}`;
}

export function normalizeHex(hex) {
  const clean = String(hex || '').replace(/^#/, '');
  if (clean.length === 3) {
    return clean
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase();
  }
  return clean.padStart(6, '0').slice(0, 6).toUpperCase();
}

export function hexLuminance(hex) {
  const h = normalizeHex(hex);
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const lin = (v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
