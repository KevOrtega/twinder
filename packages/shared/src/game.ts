import type { RoastDto } from './roasts';

export interface DeckPhoto {
  url: string;
  /** A selfie matched this photo. */
  verified: boolean;
}

export interface DeckCard {
  id: string;
  name: string;
  age: number;
  bio: string | null;
  distanceKm: number;
  photos: DeckPhoto[];
  /** At least one photo is verified. */
  verified: boolean;
  /** Only present when the user made their elo public. */
  elo: number | null;
}

export interface DeckResponse {
  cards: DeckCard[];
  roast: RoastDto | null;
}

export interface MatchDto {
  id: string;
  /** The other person's Twinder id (for blocking or reporting). */
  userId: string;
  xUsername: string;
  name: string;
  photoUrl: string | null;
  createdAt: string;
}

export interface SwipeResponse {
  match: MatchDto | null;
  roast: RoastDto | null;
}

export interface EloHistoryItem {
  at: string;
  delta: number;
  eloAfter: number;
  reason: 'like_received' | 'pass_received';
  counterpartElo: number;
}

export interface EloResponse {
  elo: number;
  isPublic: boolean;
  /** Newest first, at most 100. */
  history: EloHistoryItem[];
  selectivity: { likeRate: number; swipes: number; penalized: boolean };
  roasts: RoastDto[];
}
