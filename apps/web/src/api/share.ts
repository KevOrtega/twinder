import type { CreateShare, ShareResponse } from '@twinder/shared';
import { apiFetch, jsonBody } from './client';

export function createShare(input: CreateShare): Promise<ShareResponse> {
  return apiFetch('/api/shares', { method: 'POST', ...jsonBody(input) });
}
