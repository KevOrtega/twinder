import { Inject, Injectable } from '@nestjs/common';
import { and, eq, getTableColumns, gte, inArray, lte, ne, sql, type SQLWrapper } from 'drizzle-orm';
import { ageOn, isSelectivityPenalized, SELECTIVITY, type SwipeDirection } from '@twinder/shared';
import { DB, Database } from '../db/db';
import { blocks, photos, swipes, User, users } from '../db/schema';

export interface Candidate {
  user: User;
  distanceKm: number;
  likedMe: boolean;
  penalized: boolean;
}

const TIME_ZONE = 'America/Argentina/Buenos_Aires';

/** Birthdate bounds (inclusive, YYYY-MM-DD) for someone aged between min and max today. */
export function birthdateRange(ageMin: number, ageMax: number, now: Date): { from: string; to: string } {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now).split('-').map(Number);
  const iso = (year: number, month: number, day: number) =>
    `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  // Oldest allowed: turned ageMax+1 tomorrow at the earliest, i.e. born after today minus (ageMax+1) years.
  const oldest = new Date(Date.UTC(y - ageMax - 1, m - 1, d + 1));
  return {
    from: iso(oldest.getUTCFullYear(), oldest.getUTCMonth() + 1, oldest.getUTCDate()),
    to: iso(y - ageMin, m, d),
  };
}

/** A user can show up in decks: active, complete profile and at least one approved photo. */
export const eligibleUser = and(
  eq(users.status, 'active'),
  sql`${users.birthdate} is not null`,
  sql`${users.gender} is not null`,
  sql`cardinality(${users.interestedIn}) > 0`,
  sql`${users.lat} is not null and ${users.lng} is not null`,
  sql`exists (select 1 from ${photos} where ${photos.userId} = ${users.id} and ${photos.moderationStatus} = 'approved')`,
);

/** Neither side blocked the other. */
export function notBlocked(meId: string, otherId: SQLWrapper) {
  return sql`not exists (select 1 from ${blocks} where
    (${blocks.blockerId} = ${meId} and ${blocks.blockedId} = ${otherId}) or
    (${blocks.blockerId} = ${otherId} and ${blocks.blockedId} = ${meId}))`;
}

@Injectable()
export class CandidatesRepo {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Candidates passing every hard filter, in both directions. Ordering is up to rankDeck. */
  async find(
    me: User,
    limit = 200,
    now = new Date(),
    opts: { onlyId?: string; includeSwiped?: boolean } = {},
  ): Promise<Candidate[]> {
    const myAge = ageOn(me.birthdate!, now);
    const { from, to } = birthdateRange(me.ageMin, me.ageMax, now);
    const distance = sql<number>`(2 * 6371 * asin(sqrt(
      power(sin(radians((${users.lat} - ${me.lat}) / 2)), 2) +
      cos(radians(${me.lat})) * cos(radians(${users.lat})) *
      power(sin(radians((${users.lng} - ${me.lng}) / 2)), 2))))`;
    const likedMe = sql<boolean>`exists (select 1 from ${swipes} where ${swipes.swiperId} = ${users.id}
      and ${swipes.swipedId} = ${me.id} and ${swipes.direction} = 'like')`;

    const rows = await this.db
      .select({ user: getTableColumns(users), distanceKm: distance.mapWith(Number), likedMe })
      .from(users)
      .where(
        and(
          ne(users.id, me.id),
          eligibleUser,
          inArray(users.gender, me.interestedIn),
          sql`${me.gender}::gender = any(${users.interestedIn})`,
          gte(users.birthdate, from),
          lte(users.birthdate, to),
          lte(users.ageMin, myAge),
          gte(users.ageMax, myAge),
          sql`${distance} <= least(${me.maxDistanceKm}, ${users.maxDistanceKm})`,
          opts.onlyId ? eq(users.id, opts.onlyId) : undefined,
          notBlocked(me.id, users.id),
          opts.includeSwiped
            ? undefined
            : sql`not exists (select 1 from ${swipes} where ${swipes.swiperId} = ${me.id} and ${swipes.swipedId} = ${users.id})`,
        ),
      )
      .orderBy(sql`abs(${users.elo} - ${me.elo})`)
      .limit(limit);

    const recent = await this.recentDirections(rows.map((r) => r.user.id));
    return rows.map((r) => ({
      user: r.user,
      distanceKm: r.distanceKm,
      likedMe: Boolean(r.likedMe),
      penalized: isSelectivityPenalized(recent.get(r.user.id) ?? []),
    }));
  }

  /** Whether `targetId` passes every hard filter for `me` (already swiped or not). */
  async isCompatible(me: User, targetId: string): Promise<boolean> {
    return (await this.find(me, 1, new Date(), { onlyId: targetId, includeSwiped: true })).length > 0;
  }

  /** Last SELECTIVITY.window swipe directions of each user, newest first. */
  async recentDirections(userIds: string[]): Promise<Map<string, SwipeDirection[]>> {
    const out = new Map<string, SwipeDirection[]>();
    if (userIds.length === 0) return out;
    const ranked = this.db
      .select({
        swiperId: swipes.swiperId,
        direction: swipes.direction,
        rn: sql<number>`row_number() over (partition by ${swipes.swiperId} order by ${swipes.createdAt} desc)`.as('rn'),
      })
      .from(swipes)
      .where(inArray(swipes.swiperId, userIds))
      .as('ranked');
    const rows = await this.db
      .select({ swiperId: ranked.swiperId, direction: ranked.direction })
      .from(ranked)
      .where(lte(ranked.rn, SELECTIVITY.window));
    for (const r of rows) out.set(r.swiperId, [...(out.get(r.swiperId) ?? []), r.direction]);
    return out;
  }
}
