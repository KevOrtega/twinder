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
import { and, asc, count, eq, gt, inArray } from 'drizzle-orm';
import sharp from 'sharp';
import { DB, Database } from '../db/db';
import { photos, User, verificationAttempts } from '../db/schema';
import { detectImageType } from '../photos/image-processor';
import { STORAGE, StorageService } from '../photos/storage.service';
import { FACE_COMPARER, FaceComparer, FaceResult } from './face-comparer';
import { syncProfileVerification } from './profile-verification';

export const MAX_ATTEMPTS_PER_DAY = 5;

export interface VerificationResponse {
  /** The profile check: at least one approved photo is verified. */
  verified: boolean;
  /** 'match' when at least one photo matched in this attempt. */
  result: FaceResult;
  attemptsLeft: number;
  /** Photos that got their tick in this attempt. */
  verifiedPhotoIds: string[];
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

    const approved = await this.db
      .select({ id: photos.id, key: photos.storageKey, verifiedAt: photos.verifiedAt })
      .from(photos)
      .where(and(eq(photos.userId, me.id), eq(photos.moderationStatus, 'approved')))
      .orderBy(asc(photos.position));
    if (approved.length === 0) throw new ConflictException({ error: 'no_photos' });
    const pending = approved.filter((p) => p.verifiedAt === null);
    if (pending.length === 0) throw new ConflictException({ error: 'nothing_to_verify' });

    const used = await this.attemptsToday(me.id);
    if (used >= MAX_ATTEMPTS_PER_DAY) {
      throw new HttpException({ error: 'too_many_attempts' }, HttpStatus.TOO_MANY_REQUESTS);
    }

    const { result, matched } = await this.compareEach(await toJpeg(selfie), pending);
    const user = await this.db.transaction(async (tx) => {
      await tx.insert(verificationAttempts).values({ userId: me.id, result });
      if (matched.length > 0) await tx.update(photos).set({ verifiedAt: new Date() }).where(inArray(photos.id, matched));
      return syncProfileVerification(tx, me.id);
    });
    return {
      verified: user.verifiedAt !== null,
      result,
      attemptsLeft: MAX_ATTEMPTS_PER_DAY - used - 1,
      verifiedPhotoIds: matched,
    };
  }

  /**
   * Each photo that matches gets its own tick. Rekognition answers 'no_face' when either image has
   * no face, so a faceless profile photo (a landscape) is skipped; the attempt is 'no_face' only
   * when every comparison said so (most likely the selfie).
   */
  private async compareEach(
    selfie: Buffer,
    pending: { id: string; key: string }[],
  ): Promise<{ result: FaceResult; matched: string[] }> {
    const matched: string[] = [];
    let faceless = 0;
    for (const photo of pending) {
      const result = await this.comparer!.compare(selfie, await toJpeg(await this.storage.get(photo.key)));
      if (result === 'match') matched.push(photo.id);
      if (result === 'no_face') faceless += 1;
    }
    if (matched.length > 0) return { result: 'match', matched };
    return { result: faceless === pending.length ? 'no_face' : 'no_match', matched };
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
