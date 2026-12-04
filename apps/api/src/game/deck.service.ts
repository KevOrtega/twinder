import { Inject, Injectable } from '@nestjs/common';
import { asc, eq, and, inArray } from 'drizzle-orm';
import { ageOn, pickRoast, type DeckCard, type DeckResponse } from '@twinder/shared';
import { DB, Database } from '../db/db';
import { photos, User } from '../db/schema';
import { STORAGE, StorageService } from '../photos/storage.service';
import { CandidatesRepo, type Candidate } from './candidates.repo';
import { ProfileGate } from './profile';
import { rankDeck } from './rank';
import { RoastService } from './roast.service';

@Injectable()
export class DeckService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(STORAGE) private readonly storage: StorageService,
    private readonly candidates: CandidatesRepo,
    private readonly roasts: RoastService,
    private readonly gate: ProfileGate,
  ) {}

  async deck(me: User, limit: number, now = new Date()): Promise<DeckResponse> {
    await this.gate.assertComplete(me);
    const ranked = rankDeck(me, await this.candidates.find(me, 200, now), now).slice(0, limit);
    const cards = await this.toCards(ranked, now);
    let roast = null;
    if (cards.length === 0 && (await this.roasts.shouldShow(me.id, 'deck_empty', now))) {
      await this.roasts.record(me.id, 'deck_empty');
      roast = pickRoast('deck_empty');
    }
    return { cards, roast };
  }

  private async toCards(ranked: Candidate[], now: Date): Promise<DeckCard[]> {
    if (ranked.length === 0) return [];
    const rows = await this.db
      .select({ userId: photos.userId, key: photos.storageKey, verifiedAt: photos.verifiedAt })
      .from(photos)
      .where(and(inArray(photos.userId, ranked.map((c) => c.user.id)), eq(photos.moderationStatus, 'approved')))
      .orderBy(asc(photos.position));
    const byUser = new Map<string, typeof rows>();
    for (const r of rows) byUser.set(r.userId, [...(byUser.get(r.userId) ?? []), r]);
    return Promise.all(
      ranked.map(async ({ user, distanceKm }) => ({
        id: user.id,
        name: user.xName,
        age: ageOn(user.birthdate!, now),
        bio: user.bio,
        distanceKm: Math.max(1, Math.round(distanceKm)),
        photos: await Promise.all(
          (byUser.get(user.id) ?? []).map(async (p) => ({
            url: await this.storage.signedUrl(p.key),
            verified: p.verifiedAt !== null,
          })),
        ),
        verified: user.verifiedAt !== null,
        elo: user.eloPublic ? user.elo : null,
      })),
    );
  }
}
