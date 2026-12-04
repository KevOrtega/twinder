export const MODERATION = Symbol('MODERATION');

export interface ModerationService {
  review(image: Buffer): Promise<'approved' | 'rejected'>;
}

/** Placeholder until plan 3 plugs in a real moderation provider. */
export class PassThroughModerationService implements ModerationService {
  async review(): Promise<'approved'> {
    return 'approved';
  }
}
