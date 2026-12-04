import { DetectModerationLabelsCommand } from '@aws-sdk/client-rekognition';
import { describe, expect, it, vi } from 'vitest';
import { RekognitionModerationService } from '../../src/photos/moderation.service';

function serviceReturning(labels: { Name: string; ParentName: string }[]) {
  const send = vi.fn(async (_cmd: object) => ({ ModerationLabels: labels }));
  return { svc: new RekognitionModerationService({ send }), send };
}

describe('RekognitionModerationService', () => {
  it('rejects explicit nudity', async () => {
    const { svc } = serviceReturning([{ Name: 'Explicit Nudity', ParentName: '' }]);
    expect(await svc.review(Buffer.from('img'))).toBe('rejected');
  });

  it('rejects a child label of a blocked category', async () => {
    const { svc } = serviceReturning([{ Name: 'Graphic Violence', ParentName: 'Violence' }]);
    expect(await svc.review(Buffer.from('img'))).toBe('rejected');
  });

  it('approves labels outside the blocked categories', async () => {
    const { svc } = serviceReturning([{ Name: 'Smoking', ParentName: 'Drugs & Tobacco' }]);
    expect(await svc.review(Buffer.from('img'))).toBe('approved');
  });

  it('asks with a minimum confidence of 80 and sends the bytes', async () => {
    const { svc, send } = serviceReturning([]);
    const img = Buffer.from('img');
    await svc.review(img);
    const cmd = send.mock.calls[0][0] as DetectModerationLabelsCommand;
    expect(cmd).toBeInstanceOf(DetectModerationLabelsCommand);
    expect(cmd.input).toEqual({ Image: { Bytes: img }, MinConfidence: 80 });
  });
});
