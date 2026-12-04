import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { eloDelta, type SwipeDirection } from '@twinder/shared';
import type { Database } from '../db/db';
import { EloEvent, eloEvents, users } from '../db/schema';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

@Injectable()
export class EloService {
  /** Applies a received swipe to the target's elo. Only the target's elo changes. */
  async applySwipe(tx: Tx, targetId: string, swiperElo: number, direction: SwipeDirection): Promise<EloEvent> {
    const [target] = await tx.select({ elo: users.elo }).from(users).where(eq(users.id, targetId)).for('update');
    const delta = eloDelta(target.elo, swiperElo, direction);
    const eloAfter = target.elo + delta;
    await tx.update(users).set({ elo: eloAfter }).where(eq(users.id, targetId));
    const [event] = await tx
      .insert(eloEvents)
      .values({
        userId: targetId,
        delta,
        eloAfter,
        reason: direction === 'like' ? 'like_received' : 'pass_received',
        counterpartElo: swiperElo,
      })
      .returning();
    return event;
  }
}
