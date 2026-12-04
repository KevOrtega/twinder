import { DetectModerationLabelsCommand, type DetectModerationLabelsCommandOutput } from '@aws-sdk/client-rekognition';
import type { RekognitionLike } from '../aws/rekognition';

export const MODERATION = Symbol('MODERATION');

export interface ModerationService {
  review(image: Buffer): Promise<'approved' | 'rejected'>;
}

/** Used when no moderation provider is configured (local development). */
export class PassThroughModerationService implements ModerationService {
  async review(): Promise<'approved'> {
    return 'approved';
  }
}

export const MODERATION_MIN_CONFIDENCE = 80;

/** Top-level Rekognition categories that get a photo rejected. Never scores attractiveness. */
export const BLOCKED_CATEGORIES = new Set([
  'Explicit Nudity',
  'Explicit',
  'Violence',
  'Visually Disturbing',
  'Hate Symbols',
]);

export class RekognitionModerationService implements ModerationService {
  constructor(private readonly client: RekognitionLike) {}

  async review(image: Buffer): Promise<'approved' | 'rejected'> {
    const out = (await this.client.send(
      new DetectModerationLabelsCommand({ Image: { Bytes: image }, MinConfidence: MODERATION_MIN_CONFIDENCE }),
    )) as DetectModerationLabelsCommandOutput;
    const blocked = (out.ModerationLabels ?? []).some(
      (l) => BLOCKED_CATEGORIES.has(l.Name ?? '') || BLOCKED_CATEGORIES.has(l.ParentName ?? ''),
    );
    return blocked ? 'rejected' : 'approved';
  }
}
