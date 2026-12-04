import {
  BadGatewayException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
  BadRequestException,
} from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import type { MeResponse } from '@twinder/shared';
import { randomUUID } from 'node:crypto';
import { FETCH } from '../auth/x-oauth.client';
import { DB, Database } from '../db/db';
import { photos, User, users } from '../db/schema';
import { UsersService } from '../users/users.service';
import { detectImageType, processImage } from './image-processor';
import { MODERATION, ModerationService } from './moderation.service';
import { STORAGE, StorageService } from './storage.service';

export const MAX_PHOTOS = 6;

@Injectable()
export class PhotosService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(STORAGE) private readonly storage: StorageService,
    @Inject(MODERATION) private readonly moderation: ModerationService,
    @Inject(FETCH) private readonly fetchFn: typeof fetch,
    private readonly users: UsersService,
  ) {}

  async upload(user: User, input: Buffer): Promise<MeResponse> {
    const existing = await this.listFor(user.id);
    if (existing.length >= MAX_PHOTOS) throw new ConflictException({ error: 'max_photos' });
    if (!(await detectImageType(input))) throw new UnsupportedMediaTypeException({ error: 'unsupported_type' });

    const image = await processImage(input);
    if ((await this.moderation.review(image)) === 'rejected') {
      throw new UnprocessableEntityException({ error: 'photo_rejected' });
    }

    const taken = new Set(existing.map((p) => p.position));
    const position = [1, 2, 3, 4, 5, 6].find((n) => !taken.has(n))!;
    const id = randomUUID();
    const storageKey = `photos/${user.id}/${id}.webp`;
    await this.storage.put(storageKey, image, 'image/webp');
    await this.db.insert(photos).values({ id, userId: user.id, storageKey, position, moderationStatus: 'approved' });
    return this.users.getMe(await this.dropVerification(user));
  }

  async importFromX(user: User): Promise<MeResponse> {
    if (!user.xProfileImageUrl) throw new NotFoundException({ error: 'no_x_photo' });
    const res = await this.fetchFn(user.xProfileImageUrl.replace('_normal.', '_400x400.'));
    if (!res.ok) throw new BadGatewayException({ error: 'x_photo_unavailable' });
    return this.upload(user, Buffer.from(await res.arrayBuffer()));
  }

  async remove(user: User, photoId: string): Promise<MeResponse> {
    const existing = await this.listFor(user.id);
    const target = existing.find((p) => p.id === photoId);
    if (!target) throw new NotFoundException({ error: 'not_found' });
    if (existing.length === 1 && (await this.users.getMe(user)).profileComplete) {
      throw new ConflictException({ error: 'last_photo' });
    }
    const remaining = existing.filter((p) => p.id !== photoId);
    await this.db.transaction(async (tx) => {
      await tx.delete(photos).where(eq(photos.id, photoId));
      for (const [i, p] of remaining.entries()) {
        if (p.position !== i + 1) await tx.update(photos).set({ position: i + 1 }).where(eq(photos.id, p.id));
      }
    });
    await this.storage.delete(target.storageKey);
    return this.users.getMe(await this.dropVerification(user));
  }

  async reorder(user: User, ids: string[]): Promise<MeResponse> {
    const existing = await this.listFor(user.id);
    const isPermutation =
      ids.length === existing.length && new Set(ids).size === ids.length && ids.every((id) => existing.some((p) => p.id === id));
    if (!isPermutation) throw new BadRequestException({ error: 'invalid_order' });
    await this.db.transaction(async (tx) => {
      // Move out of the 1..6 range first so the (user, position) unique constraint never collides.
      for (const [i, id] of ids.entries()) await tx.update(photos).set({ position: 100 + i }).where(eq(photos.id, id));
      for (const [i, id] of ids.entries()) await tx.update(photos).set({ position: i + 1 }).where(eq(photos.id, id));
    });
    return this.users.getMe(user);
  }

  /** Changing photos invalidates the selfie verification (spec §6.5). */
  private async dropVerification(user: User): Promise<User> {
    if (user.verifiedAt === null) return user;
    const [updated] = await this.db.update(users).set({ verifiedAt: null }).where(eq(users.id, user.id)).returning();
    return updated;
  }

  private listFor(userId: string) {
    return this.db.select().from(photos).where(and(eq(photos.userId, userId))).orderBy(asc(photos.position));
  }
}
