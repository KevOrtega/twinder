import { useQuery } from '@tanstack/react-query';
import type { MeResponse } from '@twinder/shared';
import { apiFetch, ApiError } from './client';

export const ME_KEY = ['me'] as const;

/** The logged-in user, or null when there is no session. */
export async function fetchMe(): Promise<MeResponse | null> {
  try {
    return await apiFetch<MeResponse>('/api/me');
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

export function useMe() {
  return useQuery({ queryKey: ME_KEY, queryFn: fetchMe });
}
