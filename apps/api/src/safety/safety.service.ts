import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import type { ReportInput } from '@twinder/shared';
import { DB, Database } from '../db/db';
import { blocks, matches, reports, users } from '../db/schema';
import { orderedPair } from '../game/swipe.service';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

@Injectable()
export class SafetyService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async block(meId: string, targetId: string): Promise<void> {
    await this.assertTarget(meId, targetId);
    await this.db.transaction((tx) => this.insertBlock(tx, meId, targetId));
  }

  /** Reporting also blocks. */
  async report(meId: string, input: ReportInput): Promise<{ id: string }> {
    await this.assertTarget(meId, input.targetId);
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(reports)
        .values({ reporterId: meId, reportedId: input.targetId, reason: input.reason, comment: input.comment || null })
        .returning({ id: reports.id });
      await this.insertBlock(tx, meId, input.targetId);
      return row;
    });
  }

  /** Idempotent. Also undoes the pair's match, if any. */
  private async insertBlock(tx: Tx, blockerId: string, blockedId: string): Promise<void> {
    await tx.insert(blocks).values({ blockerId, blockedId }).onConflictDoNothing();
    const pair = orderedPair(blockerId, blockedId);
    await tx
      .update(matches)
      .set({ unmatchedAt: new Date() })
      .where(and(eq(matches.userAId, pair.userAId), eq(matches.userBId, pair.userBId), isNull(matches.unmatchedAt)));
  }

  private async assertTarget(meId: string, targetId: string): Promise<void> {
    const [target] = targetId === meId ? [] : await this.db.select({ id: users.id }).from(users).where(eq(users.id, targetId));
    if (!target) throw new NotFoundException({ error: 'not_found' });
  }
}
