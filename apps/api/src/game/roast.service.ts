import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt } from 'drizzle-orm';
import { ROASTS, type RoastId } from '@twinder/shared';
import { DB, Database } from '../db/db';
import { roastEvents } from '../db/schema';

@Injectable()
export class RoastService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** False while the roast is still in its cooldown for this user. */
  async shouldShow(userId: string, id: RoastId, now = new Date()): Promise<boolean> {
    const since = new Date(now.getTime() - ROASTS[id].cooldownHours * 3_600_000);
    const [recent] = await this.db
      .select({ id: roastEvents.id })
      .from(roastEvents)
      .where(and(eq(roastEvents.userId, userId), eq(roastEvents.roastId, id), gt(roastEvents.shownAt, since)))
      .limit(1);
    return !recent;
  }

  async record(userId: string, id: RoastId): Promise<void> {
    await this.db.insert(roastEvents).values({ userId, roastId: id });
  }
}
