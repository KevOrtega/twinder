import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { findCity, nearestCity, roundCoord, type MeResponse, type ProfileUpdate } from '@twinder/shared';
import type { XProfile } from '../auth/x-oauth.client';
import { ENV, Env } from '../config/env';
import { DB, Database } from '../db/db';
import { photos, User, users } from '../db/schema';
import { STORAGE, StorageService } from '../photos/storage.service';

@Injectable()
export class UsersService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    @Inject(STORAGE) private readonly storage: StorageService,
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

  async updateProfile(user: User, update: ProfileUpdate): Promise<MeResponse> {
    const { location, ...fields } = update;
    if ((fields.ageMin ?? user.ageMin) > (fields.ageMax ?? user.ageMax)) {
      throw new BadRequestException({
        error: 'validation',
        issues: [{ path: ['ageMin'], message: 'La edad mínima no puede ser mayor que la máxima' }],
      });
    }
    const [updated] = await this.db
      .update(users)
      .set({ ...fields, ...(location ? resolveLocation(location) : {}) })
      .where(eq(users.id, user.id))
      .returning();
    return this.getMe(updated);
  }

  async setEloVisibility(user: User, isPublic: boolean): Promise<MeResponse> {
    const [updated] = await this.db
      .update(users)
      .set({ eloPublic: isPublic })
      .where(eq(users.id, user.id))
      .returning();
    return this.getMe(updated);
  }

  async getMe(user: User): Promise<MeResponse> {
    const rows = await this.db
      .select()
      .from(photos)
      .where(and(eq(photos.userId, user.id), eq(photos.moderationStatus, 'approved')))
      .orderBy(asc(photos.position));
    const mePhotos = await Promise.all(
      rows.map(async (p) => ({
        id: p.id,
        position: p.position,
        url: await this.storage.signedUrl(p.storageKey),
        verified: p.verifiedAt !== null,
      })),
    );
    return toMeResponse(user, mePhotos, rows.length);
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
    profileComplete: isProfileComplete(user, approvedPhotos),
  };
}

export function isProfileComplete(user: User, approvedPhotos: number): boolean {
  return (
    user.birthdate !== null &&
    user.gender !== null &&
    user.interestedIn.length > 0 &&
    user.lat !== null &&
    user.lng !== null &&
    approvedPhotos > 0
  );
}

/** Stores only rounded coordinates (~1 km) plus a city name. */
function resolveLocation(location: NonNullable<ProfileUpdate['location']>) {
  if ('cityId' in location) {
    const city = findCity(location.cityId)!;
    return { lat: city.lat, lng: city.lng, city: city.name };
  }
  const lat = roundCoord(location.lat);
  const lng = roundCoord(location.lng);
  return { lat, lng, city: nearestCity(lat, lng).name };
}
