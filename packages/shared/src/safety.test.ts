import { describe, expect, it } from 'vitest';
import { REPORT_REASON_LABELS, REPORT_REASONS, reportSchema } from './safety';

const id = '00000000-0000-4000-8000-000000000000';

describe('reportSchema', () => {
  it('accepts a reason with an optional comment', () => {
    expect(reportSchema.parse({ targetId: id, reason: 'fake_profile', comment: ' usa fotos de otro ' })).toEqual({
      targetId: id,
      reason: 'fake_profile',
      comment: 'usa fotos de otro',
    });
  });

  it('rejects a 501-character comment', () => {
    expect(reportSchema.safeParse({ targetId: id, reason: 'spam', comment: 'x'.repeat(501) }).success).toBe(false);
  });

  it('rejects an unknown reason', () => {
    expect(reportSchema.safeParse({ targetId: id, reason: 'ugly' }).success).toBe(false);
  });

  it('labels every reason', () => {
    for (const r of REPORT_REASONS) expect(REPORT_REASON_LABELS[r]).toBeTruthy();
  });
});
