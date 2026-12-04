import { describe, expect, it } from 'vitest';
import type { User } from '../../src/db/schema';
import type { Candidate } from '../../src/game/candidates.repo';
import { rankDeck } from '../../src/game/rank';

const now = new Date('2026-12-04T12:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

let seq = 0;
function cand(over: Partial<User> = {}, extra: Partial<Candidate> = {}): Candidate {
  seq += 1;
  const user = {
    id: `u${seq}`,
    elo: 1000,
    lastActiveAt: daysAgo(0.5),
    createdAt: daysAgo(30),
    ...over,
  } as User;
  return { user, distanceKm: 5, likedMe: false, penalized: false, ...extra };
}

const me = { id: 'me', elo: 1000 } as User;
const ids = (cs: Candidate[]) => cs.map((c) => c.user.id);

describe('rankDeck', () => {
  it('ranks the closer elo first between otherwise equal candidates', () => {
    const far = cand({ elo: 1300 });
    const close = cand({ elo: 1050 });
    expect(ids(rankDeck(me, [far, close], now))).toEqual([close.user.id, far.user.id]);
  });

  it('puts a penalized candidate last even with the same elo', () => {
    const penalized = cand({}, { penalized: true });
    const a = cand({ elo: 1100 });
    const b = cand({ elo: 1200 });
    expect(ids(rankDeck(me, [penalized, a, b], now)).at(-1)).toBe(penalized.user.id);
  });

  it('interleaves people who liked me at positions 4 and 8', () => {
    const plain = Array.from({ length: 6 }, (_, i) => cand({ elo: 1000 + i * 10 }));
    const liked = [cand({ elo: 1300 }, { likedMe: true }), cand({ elo: 1350 }, { likedMe: true })];
    const ranked = rankDeck(me, [...liked, ...plain], now);
    expect(ranked[3].user.id).toBe(liked[0].user.id);
    expect(ranked[7].user.id).toBe(liked[1].user.id);
  });

  it('orders by score alone when nobody liked me', () => {
    const cs = [cand({ elo: 1200 }), cand({ elo: 1000 }), cand({ elo: 1100 })];
    expect(ids(rankDeck(me, cs, now))).toEqual([cs[1], cs[2], cs[0]].map((c) => c.user.id));
  });

  it('prefers recently active and new accounts', () => {
    const stale = cand({ lastActiveAt: daysAgo(30) });
    const fresh = cand({ createdAt: daysAgo(1) });
    const active = cand();
    expect(ids(rankDeck(me, [stale, active, fresh], now))).toEqual(
      [fresh, active, stale].map((c) => c.user.id),
    );
  });
});
