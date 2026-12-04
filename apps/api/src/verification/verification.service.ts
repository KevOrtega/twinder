import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { and, asc, count, eq, gt } from 'drizzle-orm';
import sharp from 'sharp';
import { DB, Database } from '../db/db';
import { photos, User, users, verificationAttempts } from '../db/schema';
import { detectImageType } from '../photos/image-processor';
import { STORAGE, StorageService } from '../photos/storage.service';
import { FACE_COMPARER, FaceComparer, FaceResult } from './face-comparer';

export const MAX_ATTEMPTS_PER_DAY = 5;

export interface VerificationResponse {
  verified: boolean;
  result: FaceResult;
  attemptsLeft: number;
}

/** Rekognition only takes JPEG/PNG; photos are stored as WebP. Also applies EXIF rotation. */
const toJpeg = (img: Buffer) => sharp(img).rotate().jpeg({ quality: 90 }).toBuffer();

@Injectable()
export class VerificationService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(STORAGE) private readonly storage: StorageService,
    @Inject(FACE_COMPARER) private readonly comparer: FaceComparer | null,
  ) {}

  /** The selfie only lives in memory for this call: it is never written anywhere. */
  async verify(me: User, selfie: Buffer | undefined, consent: boolean): Promise<VerificationResponse> {
    if (!consent) throw new BadRequestException({ error: 'consent_required' });
    if (!selfie) throw new BadRequestException({ error: 'missing_file' });
    if (!this.comparer) throw new ServiceUnavailableException({ error: 'verification_unavailable' });
    if (!(await detectImageType(selfie))) throw new UnsupportedMediaTypeException({ error: 'unsupported_type' });

    const keys = await this.db
      .select({ key: photos.storageKey })
      .from(photos)
      .where(and(eq(photos.userId, me.id), eq(photos.moderationStatus, 'approved')))
      .orderBy(asc(photos.position));
    if (keys.length === 0) throw new ConflictException({ error: 'no_photos' });

    const used = await this.attemptsToday(me.id);
    if (used >= MAX_ATTEMPTS_PER_DAY) {
      throw new HttpException({ error: 'too_many_attempts' }, HttpStatus.TOO_MANY_REQUESTS);
    }

    const result = await this.compareAll(await toJpeg(selfie), keys.map((k) => k.key));
    await this.db.insert(verificationAttempts).values({ userId: me.id, result });
    if (result === 'match') await this.db.update(users).set({ verifiedAt: new Date() }).where(eq(users.id, me.id));
    return { verified: result === 'match', result, attemptsLeft: MAX_ATTEMPTS_PER_DAY - used - 1 };
  }

  /** One match against any approved photo is enough. No face in the selfie ends it early. */
  private async compareAll(selfie: Buffer, keys: string[]): Promise<FaceResult> {
    for (const key of keys) {
      const result = await this.comparer!.compare(selfie, await toJpeg(await this.storage.get(key)));
      if (result !== 'no_match') return result;
    }
    return 'no_match';
  }

  private async attemptsToday(userId: string): Promise<number> {
    const since = new Date(Date.now() - 24 * 3_600_000);
    const [row] = await this.db
      .select({ n: count() })
      .from(verificationAttempts)
      .where(and(eq(verificationAttempts.userId, userId), gt(verificationAttempts.createdAt, since)));
    return row.n;
  }
}
