import type { DeckResponse, EloResponse, MatchDto, SwipeResponse } from '@twinder/shared';
import { apiFetch, jsonBody } from './client';

export function fetchDeck(): Promise<DeckResponse> {
  return apiFetch('/api/deck');
}

export function swipe(targetId: string, direction: 'like' | 'pass'): Promise<SwipeResponse> {
  return apiFetch('/api/swipes', { method: 'POST', ...jsonBody({ targetId, direction }) });
}

export function fetchMatches(): Promise<MatchDto[]> {
  return apiFetch('/api/matches');
}

export function unmatch(id: string): Promise<void> {
  return apiFetch(`/api/matches/${id}`, { method: 'DELETE' });
}

export function fetchElo(): Promise<EloResponse> {
  return apiFetch('/api/me/elo');
}
