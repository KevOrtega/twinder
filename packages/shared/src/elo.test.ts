import { describe, expect, it } from 'vitest';
import { eloDelta, isSelectivityPenalized, likeRate, type SwipeDirection } from './elo';

const swipes = (likes: number, total: number) =>
  Array.from({ length: total }, (_, i): SwipeDirection => (i < likes ? 'like' : 'pass'));

describe('eloDelta', () => {
  it('gives +16 / -16 between equals', () => {
    expect(eloDelta(1000, 1000, 'like')).toBe(16);
    expect(eloDelta(1000, 1000, 'pass')).toBe(-16);
  });

  it('values a like from a higher-rated swiper more', () => {
    expect(eloDelta(1000, 1400, 'like')).toBeGreaterThan(eloDelta(1000, 1000, 'like'));
  });

  it('weighs a pass from a much higher-rated swiper less', () => {
    expect(Math.abs(eloDelta(1000, 1400, 'pass'))).toBeLessThan(16);
  });

  it('never takes the elo below zero', () => {
    expect(eloDelta(5, 5, 'pass')).toBe(-5);
    expect(eloDelta(0, 0, 'pass')).toBe(0);
  });
});

describe('selectivity', () => {
  it('does not penalize with fewer than 20 swipes', () => {
    expect(isSelectivityPenalized(swipes(19, 19))).toBe(false);
  });

  it('penalizes 41 likes out of 50', () => {
    expect(isSelectivityPenalized(swipes(41, 50))).toBe(true);
  });

  it('does not penalize exactly 80%', () => {
    expect(isSelectivityPenalized(swipes(40, 50))).toBe(false);
  });

  it('has a like rate of 0 without swipes', () => {
    expect(likeRate([])).toBe(0);
  });
});
