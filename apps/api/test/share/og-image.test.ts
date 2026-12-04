import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { renderOgPng, renderShareSvg } from '../../src/share/og-image';

describe('open graph image', () => {
  it('escapes the text in the SVG', () => {
    const svg = renderShareSvg({ text: 'a <script>"& b' });
    expect(svg).toContain('&lt;script&gt;&quot;&amp;');
    expect(svg).not.toContain('<script>');
  });

  it('wraps long text in at most 5 lines with an ellipsis', () => {
    const svg = renderShareSvg({ text: 'palabra '.repeat(60) });
    const lines = svg.match(/<tspan/g) ?? [];
    expect(lines.length).toBeLessThanOrEqual(5);
    expect(svg).toContain('…');
  });

  it('renders a 1200x630 PNG', async () => {
    const png = await renderOgPng({ text: 'Twinder me dijo: «bio en blanco, aura en negativo»' });
    const meta = await sharp(png).metadata();
    expect(meta).toMatchObject({ format: 'png', width: 1200, height: 630 });
  });
});
