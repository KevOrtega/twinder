import { useQueryClient } from '@tanstack/react-query';
import type { MeResponse } from '@twinder/shared';
import { useCallback } from 'react';
import { ME_KEY } from '../api/me';

/** Stores a fresh MeResponse returned by any profile mutation. */
export function useSaveMe() {
  const client = useQueryClient();
  return useCallback((me: MeResponse) => client.setQueryData(ME_KEY, me), [client]);
}
