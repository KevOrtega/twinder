import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eloEvents, matches, swipes, users } from '../src/db/schema';
import { createTestDb, TestDb } from './support/test-db';

describe('game tables', () => {
  let t: TestDb;
  let a: string;
  let b: string;

  beforeAll(async () => {
    t = await createTestDb();
    const rows = await t.db
      .insert(users)
      .values([
        { xUserId: '1', xUsername: 'a', xName: 'A' },
        { xUserId: '2', xUsername: 'b', xName: 'B' },
      ])
      .returning();
    [a, b] = rows.map((r) => r.id).sort();
  });

  afterAll(async () => {
    await t.close();
  });

  it('rejects a second swipe for the same pair', async () => {
    await t.db.insert(swipes).values({ swiperId: a, swipedId: b, direction: 'like' });
    await expect(
      t.db.insert(swipes).values({ swiperId: a, swipedId: b, direction: 'pass' }),
    ).rejects.toThrow();
  });

  it('rejects a second match for the same pair', async () => {
    await t.db.insert(matches).values({ userAId: a, userBId: b });
    await expect(t.db.insert(matches).values({ userAId: a, userBId: b })).rejects.toThrow();
  });

  it('keeps elo events free of any reference to the counterpart', async () => {
    await t.db
      .insert(eloEvents)
      .values({ userId: a, delta: 16, eloAfter: 1016, reason: 'like_received', counterpartElo: 1000 });
    const res = await t.db.execute(sql`
      select kcu.column_name
      from information_schema.table_constraints tc
      join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name
      where tc.table_name = 'elo_events' and tc.constraint_type = 'FOREIGN KEY'`);
    expect(res.rows.map((r) => r.column_name)).toEqual(['user_id']);
  });
});
