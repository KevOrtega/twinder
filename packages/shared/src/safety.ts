import { z } from 'zod';

export const REPORT_REASONS = [
  'fake_profile',
  'harassment',
  'inappropriate_photos',
  'underage',
  'spam',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  fake_profile: 'Perfil falso',
  harassment: 'Acoso o mensajes ofensivos',
  inappropriate_photos: 'Fotos inapropiadas',
  underage: 'Parece menor de edad',
  spam: 'Spam o estafa',
  other: 'Otro',
};

export const MAX_REPORT_COMMENT = 500;

export const reportSchema = z.strictObject({
  targetId: z.uuid(),
  reason: z.enum(REPORT_REASONS),
  comment: z.string().trim().max(MAX_REPORT_COMMENT).optional(),
});
export type ReportInput = z.infer<typeof reportSchema>;

export const blockSchema = z.strictObject({ targetId: z.uuid() });
