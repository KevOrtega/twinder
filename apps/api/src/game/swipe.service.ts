import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, count, eq, gt, or, sql } from 'drizzle-orm';
import {
  isSelectivityPenalized,
  pickRoast,
  type MatchDto,
  type RoastId,
  type SwipeDirection,
  type SwipeResponse,
} from '@twinder/shared';
import { DB, Database } from '../db/db';
import { Match, matches, photos, swipes, User, users } from '../db/schema';
import { STORAGE, StorageService } from '../photos/storage.service';
import { isProfileComplete } from '../users/users.service';
import { CandidatesRepo } from './candidates.repo';
import { EloService } from './elo.service';
import { ProfileGate } from './profile';
import { RoastService } from './roast.service';

export const MATCH_STREAK = { count: 3, hours: 24 } as const;

/** Stores the pair ordered so (A,B) and (B,A) hit the same unique key. */
export function orderedPair(x: string, y: string): { userAId: string; userBId: string } {
  return x < y ? { userAId: x, userBId: y } : { userAId: y, userBId: x };
}

@Injectable()
export class SwipeService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(STORAGE) private readonly storage: StorageService,
    private readonly elo: EloService,
    private readonly gate: ProfileGate,
    private readonly roasts: RoastService,
    private readonly candidates: CandidatesRepo,
  ) {}

  async swipe(me: User, targetId: string, direction: SwipeDirection): Promise<SwipeResponse> {
    await this.gate.assertComplete(me);
    const target = await this.findPlayable(me, targetId);
    const pair = orderedPair(me.id, target.id);

    const match = await this.db.transaction(async (tx) => {
      // Serializes swipes within the same pair, so two crossed likes always see each other.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${pair.userAId + pair.userBId}))`);
      const inserted = await tx
        .insert(swipes)
        .values({ swiperId: me.id, swipedId: target.id, direction })
        .onConflictDoNothing()
        .returning({ id: swipes.id });
      if (inserted.length === 0) throw new ConflictException({ error: 'already_swiped' });
      await this.elo.applySwipe(tx, target.id, me.elo, direction);
      if (direction !== 'like') return null;
      const [reciprocal] = await tx
        .select({ id: swipes.id })
        .from(swipes)
        .where(and(eq(swipes.swiperId, target.id), eq(swipes.swipedId, me.id), eq(swipes.direction, 'like')));
      if (!reciprocal) return null;
      await tx.insert(matches).values(pair).onConflictDoNothing();
      const [row] = await tx
        .select()
        .from(matches)
        .where(and(eq(matches.userAId, pair.userAId), eq(matches.userBId, pair.userBId)));
      return row;
    });

    return {
      match: match ? await this.toMatchDto(match, target) : null,
      roast: await this.toastRoast(me.id),
    };
  }

  /** Someone you can swipe: exists, isn't you, active and with a complete profile. */
  private async findPlayable(me: User, targetId: string): Promise<User> {
    const notFound = () => new NotFoundException({ error: 'not_found' });
    if (targetId === me.id) throw notFound();
    const [target] = await this.db.select().from(users).where(eq(users.id, targetId));
    if (!target || target.status !== 'active') throw notFound();
    if (!isProfileComplete(target, await this.gate.approvedPhotos(target.id))) throw notFound();
    return target;
  }

  async toMatchDto(match: Match, other: User): Promise<MatchDto> {
    const [photo] = await this.db
      .select({ key: photos.storageKey })
      .from(photos)
      .where(and(eq(photos.userId, other.id), eq(photos.moderationStatus, 'approved')))
      .orderBy(asc(photos.position))
      .limit(1);
    return {
      id: match.id,
      xUsername: other.xUsername,
      name: other.xName,
      photoUrl: photo ? await this.storage.signedUrl(photo.key) : null,
      createdAt: match.createdAt.toISOString(),
    };
  }

  /** At most one toast per swipe; a match streak beats the like-everything roast. */
  private async toastRoast(userId: string) {
    const candidates: RoastId[] = [];
    if (await this.hasMatchStreak(userId)) candidates.push('match_streak');
    const recent = (await this.candidates.recentDirections([userId])).get(userId) ?? [];
    if (isSelectivityPenalized(recent)) candidates.push('like_rate_high');
    for (const id of candidates) {
      if (await this.roasts.shouldShow(userId, id)) {
        await this.roasts.record(userId, id);
        return pickRoast(id);
      }
    }
    return null;
  }

  private async hasMatchStreak(userId: string): Promise<boolean> {
    const since = new Date(Date.now() - MATCH_STREAK.hours * 3_600_000);
    const [row] = await this.db
      .select({ n: count() })
      .from(matches)
      .where(and(or(eq(matches.userAId, userId), eq(matches.userBId, userId)), gt(matches.createdAt, since)));
    return row.n >= MATCH_STREAK.count;
  }
}
