export type SwipeDirection = 'like' | 'pass';

export const ELO = { initial: 1000, k: 32, scale: 400 } as const;

export const SELECTIVITY = {
  window: 50,
  minSwipes: 20,
  maxLikeRate: 0.8,
  visibilityFactor: 0.5,
} as const;

/** Probability that `target` "wins" against `swiper` (i.e. gets the like). */
export function expectedScore(target: number, swiper: number): number {
  return 1 / (1 + 10 ** ((swiper - target) / ELO.scale));
}

/** Elo change for the user who receives the swipe. Never leaves the elo below 0. */
export function eloDelta(target: number, swiper: number, direction: SwipeDirection): number {
  const e = expectedScore(target, swiper);
  const raw = direction === 'like' ? ELO.k * (1 - e) : -ELO.k * e;
  return Math.max(Math.round(raw), -target) || 0;
}

export function likeRate(recentDirections: SwipeDirection[]): number {
  if (recentDirections.length === 0) return 0;
  return recentDirections.filter((d) => d === 'like').length / recentDirections.length;
}

/** `recentDirections` must already be trimmed to the last SELECTIVITY.window swipes. */
export function isSelectivityPenalized(recentDirections: SwipeDirection[]): boolean {
  return (
    recentDirections.length >= SELECTIVITY.minSwipes &&
    likeRate(recentDirections) > SELECTIVITY.maxLikeRate
  );
}

/** How the deck is ordered (see rankDeck in the API). Shown to users in "Cómo funciona". */
export const DECK = {
  weights: { eloCloseness: 0.5, activity: 0.3, newAccount: 0.2 },
  /** Elo gap at which closeness reaches 0. */
  maxEloGap: 400,
  newAccountDays: 3,
  /** Every Nth card comes from people who already liked you, when there are any. */
  mutualInterestEvery: 4,
} as const;
