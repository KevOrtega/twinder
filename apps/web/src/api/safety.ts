import type { ReportReason } from '@twinder/shared';
import { apiFetch, jsonBody } from './client';

export function block(targetId: string): Promise<void> {
  return apiFetch('/api/blocks', { method: 'POST', ...jsonBody({ targetId }) });
}

export function report(targetId: string, reason: ReportReason, comment?: string): Promise<{ id: string }> {
  return apiFetch('/api/reports', { method: 'POST', ...jsonBody({ targetId, reason, comment }) });
}
