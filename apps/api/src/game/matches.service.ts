import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import type { MatchDto } from '@twinder/shared';
import { DB, Database } from '../db/db';
import { matches, User, users } from '../db/schema';
import { notBlocked } from './candidates.repo';
import { SwipeService } from './swipe.service';

const involves = (userId: string) => or(eq(matches.userAId, userId), eq(matches.userBId, userId));

@Injectable()
export class MatchesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly swipes: SwipeService,
  ) {}

  /** Active matches, newest first. */
  async list(me: User): Promise<MatchDto[]> {
    const rows = await this.db
      .select({ match: matches, other: users })
      .from(matches)
      .innerJoin(
        users,
        sql`${users.id} = case when ${matches.userAId} = ${me.id} then ${matches.userBId} else ${matches.userAId} end`,
      )
      .where(and(involves(me.id), isNull(matches.unmatchedAt), eq(users.status, 'active'), notBlocked(me.id, users.id)))
      .orderBy(desc(matches.createdAt));
    return Promise.all(rows.map((r) => this.swipes.toMatchDto(r.match, r.other)));
  }

  /** Only someone in the match can undo it. The pair stays out of both decks (both already swiped). */
  async unmatch(me: User, matchId: string): Promise<void> {
    const updated = await this.db
      .update(matches)
      .set({ unmatchedAt: new Date() })
      .where(and(eq(matches.id, matchId), involves(me.id), isNull(matches.unmatchedAt)))
      .returning({ id: matches.id });
    if (updated.length === 0) throw new NotFoundException({ error: 'not_found' });
  }
}
