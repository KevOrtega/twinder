import { describe, expect, it } from 'vitest';
import { ageOn, profileUpdateSchema, roundCoord } from './profile';
import { CITIES } from './cities';

describe('ageOn', () => {
  it('counts a birthday that is today in Buenos Aires', () => {
    expect(ageOn('2008-12-02', new Date('2026-12-02T12:00:00-03:00'))).toBe(18);
  });

  it('does not count a birthday that is tomorrow', () => {
    expect(ageOn('2008-12-03', new Date('2026-12-02T23:30:00-03:00'))).toBe(17);
  });

  it('uses the Buenos Aires date, not UTC', () => {
    // 02:30 UTC on Dec 3 is still Dec 2 in Buenos Aires
    expect(ageOn('2008-12-03', new Date('2026-12-03T02:30:00Z'))).toBe(17);
  });
});

describe('profileUpdateSchema', () => {
  it('rejects ageMin greater than ageMax', () => {
    expect(profileUpdateSchema.safeParse({ ageMin: 30, ageMax: 25 }).success).toBe(false);
  });

  it('rejects an empty interestedIn', () => {
    expect(profileUpdateSchema.safeParse({ interestedIn: [] }).success).toBe(false);
  });

  it('rejects a bio longer than 500 characters', () => {
    expect(profileUpdateSchema.safeParse({ bio: 'x'.repeat(501) }).success).toBe(false);
  });

  it('rejects an unknown city', () => {
    expect(profileUpdateSchema.safeParse({ location: { cityId: 'narnia' } }).success).toBe(false);
  });

  it('accepts a known city', () => {
    expect(profileUpdateSchema.safeParse({ location: { cityId: 'caba' } }).success).toBe(true);
  });

  it('rejects someone under 18', () => {
    const today = new Date();
    const seventeen = `${today.getFullYear() - 17}-01-01`;
    const res = profileUpdateSchema.safeParse({ birthdate: seventeen });
    expect(res.success).toBe(false);
    expect(res.error?.issues[0].path).toEqual(['birthdate']);
  });
});

describe('roundCoord', () => {
  it('rounds to 2 decimals', () => {
    expect(roundCoord(-34.603722)).toBe(-34.6);
  });
});

describe('CITIES', () => {
  it('has CABA plus the 23 provincial capitals with unique ids', () => {
    expect(CITIES).toHaveLength(24);
    expect(new Set(CITIES.map((c) => c.id)).size).toBe(24);
  });
});

describe('profileUpdateSchema strictness', () => {
  it('rejects unknown fields such as elo', () => {
    expect(profileUpdateSchema.safeParse({ elo: 3000 }).success).toBe(false);
  });
});
