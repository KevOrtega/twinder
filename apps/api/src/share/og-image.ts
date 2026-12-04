import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
const MAX_LINE_CHARS = 28;
const MAX_LINES = 5;

/** apps/api/assets, from both src/share (tests) and dist/share (production). */
const LOGO_DATA_URI = `data:image/png;base64,${readFileSync(join(__dirname, '../../assets/logo.png')).toString('base64')}`;

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Greedy word wrap; the last line gets an ellipsis when the text does not fit. */
export function wrap(text: string, max = MAX_LINE_CHARS, maxLines = MAX_LINES): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= max || !current) current = next;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1].slice(0, max - 1)}…`;
  return kept;
}

export function renderShareSvg(share: { text: string }): string {
  const lines = wrap(share.text);
  const lineHeight = 72;
  const startY = 330 - ((lines.length - 1) * lineHeight) / 2;
  const tspans = lines
    .map((l, i) => `<tspan x="600" y="${startY + i * lineHeight}">${escapeXml(l)}</tspan>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ff3d8b"/>
      <stop offset="1" stop-color="#29b6f6"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <image href="${LOGO_DATA_URI}" x="48" y="36" width="96" height="96"/>
  <text x="160" y="104" font-family="DejaVu Sans, sans-serif" font-size="52" font-weight="bold" fill="#fff">Twinder</text>
  <text text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="56" font-weight="bold" fill="#fff">${tspans}</text>
  <text x="600" y="590" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="28" fill="#ffffffcc">twinder · el algoritmo que no te miente</text>
</svg>`;
}

export function renderOgPng(share: { text: string }): Promise<Buffer> {
  return sharp(Buffer.from(renderShareSvg(share))).png().toBuffer();
}
