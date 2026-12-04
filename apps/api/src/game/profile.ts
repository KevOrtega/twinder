import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { and, count, eq } from 'drizzle-orm';
import { DB, Database } from '../db/db';
import { photos, User } from '../db/schema';
import { isProfileComplete } from '../users/users.service';

@Injectable()
export class ProfileGate {
  constructor(@Inject(DB) private readonly db: Database) {}

  async approvedPhotos(userId: string): Promise<number> {
    const [row] = await this.db
      .select({ n: count() })
      .from(photos)
      .where(and(eq(photos.userId, userId), eq(photos.moderationStatus, 'approved')));
    return row.n;
  }

  /** Throws 409 profile_incomplete unless the user can play. */
  async assertComplete(user: User): Promise<void> {
    if (!isProfileComplete(user, await this.approvedPhotos(user.id))) {
      throw new ConflictException({ error: 'profile_incomplete' });
    }
  }
}
