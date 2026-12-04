import { describe, expect, it } from 'vitest';
import { pickRoast, ROASTS } from './roasts';

const defs = Object.values(ROASTS);

describe('roast catalog', () => {
  it('gives every roast at least one text', () => {
    for (const r of defs) expect(r.texts.length).toBeGreaterThan(0);
  });

  it('gives every toast roast a cooldown', () => {
    for (const r of defs.filter((d) => d.kind === 'toast')) expect(r.cooldownHours).toBeGreaterThan(0);
  });

  it('never mentions physical traits (roasts target behavior)', () => {
    const forbidden = /piel|gord|flac|feo|fea|negr|marr|peso|altura|calv/i;
    for (const r of defs) {
      for (const text of [...r.texts, r.tip ?? '']) expect(text).not.toMatch(forbidden);
    }
  });

  it('picks the text and tip of a roast', () => {
    expect(pickRoast('bio_empty')).toEqual({
      id: 'bio_empty',
      text: 'bio en blanco, aura en negativo',
      tip: 'Escribí algo. Lo que sea. Bueno, casi lo que sea.',
      shareable: true,
    });
  });
});
