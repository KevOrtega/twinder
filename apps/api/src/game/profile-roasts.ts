import type { RoastId } from '@twinder/shared';
import type { EloEvent, User } from '../db/schema';

export const PASS_STREAK = 10;

/** Profile roasts that apply while their condition holds. `lastEvents` is newest first. */
export function profileRoasts(me: User, approvedPhotos: number, lastEvents: EloEvent[]): RoastId[] {
  const out: RoastId[] = [];
  if (!me.bio?.trim()) out.push('bio_empty');
  if (approvedPhotos === 1) out.push('single_photo');
  if (me.verifiedAt === null) out.push('not_verified');
  const recent = lastEvents.slice(0, PASS_STREAK);
  if (recent.length === PASS_STREAK && recent.every((e) => e.reason === 'pass_received')) {
    out.push('pass_streak');
  }
  if (me.eloPublic) out.push('elo_public');
  return out;
}
