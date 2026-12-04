import type { AdminReportDto, ResolveReport } from '@twinder/shared';
import { apiFetch, jsonBody } from './client';

export function fetchReports(): Promise<AdminReportDto[]> {
  return apiFetch('/api/admin/reports');
}

export function resolveReport(id: string, action: ResolveReport): Promise<void> {
  return apiFetch(`/api/admin/reports/${id}/resolve`, { method: 'POST', ...jsonBody(action) });
}
