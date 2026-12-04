import { z } from 'zod';
import type { ReportReason } from './safety';

export interface AdminReportDto {
  id: string;
  reason: ReportReason;
  comment: string | null;
  createdAt: string;
  reporter: { id: string; xUsername: string };
  reported: {
    id: string;
    xUsername: string;
    xName: string;
    bio: string | null;
    status: 'active' | 'suspended';
    openReports: number;
    photos: { id: string; url: string; moderationStatus: 'pending' | 'approved' | 'rejected' }[];
  };
}

export const resolveReportSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('dismiss') }),
  z.strictObject({ action: z.literal('hide_photo'), photoId: z.uuid() }),
  z.strictObject({ action: z.literal('suspend') }),
]);
export type ResolveReport = z.infer<typeof resolveReportSchema>;
