import { eq } from 'drizzle-orm';
import type { Database } from '../../src/db/db';
import { NewUser, photos, User, users } from '../../src/db/schema';

let seq = 0;

/** Inserts a user with a complete profile (CABA, man looking for women, born 1995, 1 approved photo). */
export async function seedUser(
  db: Database,
  overrides: Partial<NewUser> & { photos?: number } = {},
): Promise<User> {
  const { photos: photoCount = 1, ...fields } = overrides;
  seq += 1;
  const [user] = await db
    .insert(users)
    .values({
      xUserId: `seed-${seq}`,
      xUsername: `seed_user_${seq}`,
      xName: `Seed ${seq}`,
      birthdate: '1995-06-15',
      gender: 'man',
      interestedIn: ['woman'],
      lat: -34.6,
      lng: -58.38,
      city: 'Ciudad Autónoma de Buenos Aires',
      ...fields,
    })
    .returning();
  for (let i = 1; i <= photoCount; i++) {
    await db.insert(photos).values({
      userId: user.id,
      storageKey: `photos/${user.id}/${i}.webp`,
      position: i,
      moderationStatus: 'approved',
    });
  }
  return user;
}

/** Completes the profile of an existing user (e.g. the one created by the fake X login). */
export async function completeProfile(db: Database, xUserId: string, fields: Partial<NewUser> = {}) {
  const [user] = await db
    .update(users)
    .set({
      birthdate: '1995-06-15',
      gender: 'man',
      interestedIn: ['woman'],
      lat: -34.6,
      lng: -58.38,
      city: 'Ciudad Autónoma de Buenos Aires',
      ...fields,
    })
    .where(eq(users.xUserId, xUserId))
    .returning();
  await db
    .insert(photos)
    .values({ userId: user.id, storageKey: `photos/${user.id}/me.webp`, position: 1, moderationStatus: 'approved' })
    .onConflictDoNothing();
  return user;
}
