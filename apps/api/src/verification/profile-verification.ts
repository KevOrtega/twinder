import { and, eq, isNotNull, sql } from 'drizzle-orm';
import type { Database } from '../db/db';
import { photos, User, users } from '../db/schema';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * The profile check follows the photos (spec §6.5): verified while at least one approved photo
 * has its own tick. Keeps the original date when it stays verified.
 */
export async function syncProfileVerification(db: Database | Tx, userId: string): Promise<User> {
  const hasVerifiedPhoto = sql`exists (${db
    .select({ one: sql`1` })
    .from(photos)
    .where(and(eq(photos.userId, userId), eq(photos.moderationStatus, 'approved'), isNotNull(photos.verifiedAt)))})`;
  const [user] = await db
    .update(users)
    .set({ verifiedAt: sql`case when ${hasVerifiedPhoto} then coalesce(${users.verifiedAt}, now()) else null end` })
    .where(eq(users.id, userId))
    .returning();
  return user;
}
