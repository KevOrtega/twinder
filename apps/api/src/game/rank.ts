import { DECK, SELECTIVITY } from '@twinder/shared';
import type { User } from '../db/schema';
import type { Candidate } from './candidates.repo';

const DAY_MS = 86_400_000;

function activity(lastActiveAt: Date, now: Date): number {
  const days = (now.getTime() - lastActiveAt.getTime()) / DAY_MS;
  if (days <= 1) return 1;
  if (days <= 7) return 0.5;
  return 0.1;
}

export function deckScore(me: User, c: Candidate, now: Date): number {
  const { weights, maxEloGap, newAccountDays } = DECK;
  const eloCloseness = 1 - Math.min(Math.abs(c.user.elo - me.elo), maxEloGap) / maxEloGap;
  const isNew = now.getTime() - c.user.createdAt.getTime() < newAccountDays * DAY_MS ? 1 : 0;
  const score =
    weights.eloCloseness * eloCloseness +
    weights.activity * activity(c.user.lastActiveAt, now) +
    weights.newAccount * isNew;
  return c.penalized ? score * SELECTIVITY.visibilityFactor : score;
}

/** Orders the deck by score, then interleaves people who liked me at positions 4, 8, 12… */
export function rankDeck(me: User, candidates: Candidate[], now: Date): Candidate[] {
  const sorted = candidates
    .map((c) => ({ c, s: deckScore(me, c, now) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.c);
  const liked = sorted.filter((c) => c.likedMe);
  const rest = sorted.filter((c) => !c.likedMe);
  const out: Candidate[] = [];
  while (liked.length || rest.length) {
    const slotForLiked = (out.length + 1) % DECK.mutualInterestEvery === 0;
    const next = (slotForLiked ? liked.shift() : rest.shift()) ?? liked.shift() ?? rest.shift();
    out.push(next!);
  }
  return out;
}
