import { describe, expect, it } from 'vitest';
import { createShareSchema, shareText, xIntentUrl } from './share';

describe('share helpers', () => {
  it('builds the X web intent url', () => {
    expect(xIntentUrl('a b', 'https://t/s/1')).toBe('https://x.com/intent/post?text=a%20b&url=https%3A%2F%2Ft%2Fs%2F1');
  });

  it('writes the text for a roast', () => {
    expect(shareText({ kind: 'roast', text: 'bio en blanco, aura en negativo' })).toBe(
      'Twinder me dijo: «bio en blanco, aura en negativo»',
    );
  });

  it('writes the text for an elo', () => {
    expect(shareText({ kind: 'elo', elo: 1234 })).toBe('Mi elo en Twinder es 1234. ¿Y el tuyo?');
  });

  it('validates the share input', () => {
    expect(createShareSchema.safeParse({ kind: 'roast', roastId: 'bio_empty' }).success).toBe(true);
    expect(createShareSchema.safeParse({ kind: 'roast', roastId: 'nope' }).success).toBe(false);
    expect(createShareSchema.safeParse({ kind: 'elo' }).success).toBe(true);
  });
});
