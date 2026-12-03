import { describe, expect, it } from 'vitest';
import { nearestCity } from './cities';

describe('nearestCity', () => {
  it('finds CABA for the Obelisco', () => {
    expect(nearestCity(-34.603722, -58.381592).id).toBe('caba');
  });

  it('finds Ushuaia far in the south', () => {
    expect(nearestCity(-54.0, -67.5).id).toBe('ushuaia');
  });
});
