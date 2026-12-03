import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq } from 'drizzle-orm';
import type { MeResponse } from '@twinder/shared';
import type { XProfile } from '../auth/x-oauth.client';
import { ENV, Env } from '../config/env';
import { DB, Database } from '../db/db';
import { photos, User, users } from '../db/schema';

@Injectable()
export class UsersService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Creates or refreshes the user from X. Never overwrites what the user edited in Twinder. */
  async upsertFromX(p: XProfile): Promise<User> {
    const role = this.env.ADMIN_X_USER_IDS.includes(p.id) ? 'admin' : 'user';
    const fromX = { xUsername: p.username, xName: p.name, xProfileImageUrl: p.profileImageUrl };
    const [user] = await this.db
      .insert(users)
      .values({ xUserId: p.id, ...fromX, bio: p.description, role })
      .onConflictDoUpdate({ target: users.xUserId, set: { ...fromX, role, lastActiveAt: new Date() } })
      .returning();
    return user;
  }

  async getMe(user: User): Promise<MeResponse> {
    const [{ n }] = await this.db
      .select({ n: count() })
      .from(photos)
      .where(and(eq(photos.userId, user.id), eq(photos.moderationStatus, 'approved')));
    return toMeResponse(user, [], n);
  }
}

export function toMeResponse(user: User, mePhotos: MeResponse['photos'], approvedPhotos: number): MeResponse {
  return {
    id: user.id,
    xUsername: user.xUsername,
    xName: user.xName,
    birthdate: user.birthdate,
    gender: user.gender,
    interestedIn: user.interestedIn,
    bio: user.bio,
    city: user.city,
    maxDistanceKm: user.maxDistanceKm,
    ageMin: user.ageMin,
    ageMax: user.ageMax,
    elo: user.elo,
    eloPublic: user.eloPublic,
    verified: user.verifiedAt !== null,
    role: user.role,
    photos: mePhotos,
    profileComplete:
      user.birthdate !== null &&
      user.gender !== null &&
      user.interestedIn.length > 0 &&
      user.city !== null &&
      approvedPhotos > 0,
  };
}
