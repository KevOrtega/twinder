import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { users } from '../src/db/schema';
import { createTestDb, TestDb } from './support/test-db';

describe('database', () => {
  let t: TestDb;

  beforeAll(async () => {
    t = await createTestDb();
  });

  afterAll(async () => {
    await t.close();
  });

  it('has the pgvector extension enabled', async () => {
    const res = await t.db.execute(sql`select extname from pg_extension where extname = 'vector'`);
    expect(res.rows).toHaveLength(1);
  });

  it('rejects two users with the same x_user_id', async () => {
    const row = { xUserId: '42', xUsername: 'a', xName: 'A' };
    await t.db.insert(users).values(row);
    await expect(t.db.insert(users).values({ ...row, xUsername: 'b' })).rejects.toThrow();
  });

  it('applies the defaults from the spec to a new user', async () => {
    const [u] = await t.db.insert(users).values({ xUserId: '7', xUsername: 'c', xName: 'C' }).returning();
    expect(u.elo).toBe(1000);
    expect(u.eloPublic).toBe(false);
    expect(u.role).toBe('user');
    expect(u.status).toBe('active');
  });
});
