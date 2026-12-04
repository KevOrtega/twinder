import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { isSelectivityPenalized, likeRate, pickRoast, type EloResponse } from '@twinder/shared';
import { CurrentUser, SessionGuard } from '../auth/session.guard';
import { DB, Database } from '../db/db';
import { eloEvents, User } from '../db/schema';
import { CandidatesRepo } from './candidates.repo';
import { ProfileGate } from './profile';
import { profileRoasts } from './profile-roasts';

export const ELO_HISTORY_LIMIT = 100;

@Controller('me/elo')
@UseGuards(SessionGuard)
export class EloController {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly candidates: CandidatesRepo,
    private readonly gate: ProfileGate,
  ) {}

  @Get()
  async elo(@CurrentUser() me: User): Promise<EloResponse> {
    const events = await this.db
      .select()
      .from(eloEvents)
      .where(eq(eloEvents.userId, me.id))
      .orderBy(desc(eloEvents.createdAt), desc(eloEvents.id))
      .limit(ELO_HISTORY_LIMIT);
    const recent = (await this.candidates.recentDirections([me.id])).get(me.id) ?? [];
    const photos = await this.gate.approvedPhotos(me.id);
    return {
      elo: me.elo,
      isPublic: me.eloPublic,
      history: events.map((e) => ({
        at: e.createdAt.toISOString(),
        delta: e.delta,
        eloAfter: e.eloAfter,
        reason: e.reason,
        counterpartElo: e.counterpartElo,
      })),
      selectivity: {
        likeRate: likeRate(recent),
        swipes: recent.length,
        penalized: isSelectivityPenalized(recent),
      },
      roasts: profileRoasts(me, photos, events).map((id) => pickRoast(id)),
    };
  }
}
