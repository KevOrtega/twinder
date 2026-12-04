import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { blocks, users } from '../src/db/schema';
import { createTestDb, TestDb } from './support/test-db';

describe('safety tables', () => {
  let t: TestDb;

  beforeAll(async () => {
    t = await createTestDb();
  });

  afterAll(async () => {
    await t.close();
  });

  it('rejects a repeated block', async () => {
    const [a, b] = await t.db
      .insert(users)
      .values([
        { xUserId: '1', xUsername: 'a', xName: 'A' },
        { xUserId: '2', xUsername: 'b', xName: 'B' },
      ])
      .returning();
    await t.db.insert(blocks).values({ blockerId: a.id, blockedId: b.id });
    await expect(t.db.insert(blocks).values({ blockerId: a.id, blockedId: b.id })).rejects.toThrow();
  });

  it('has no column that could hold the selfie', async () => {
    const res = await t.db.execute(sql`
      select column_name, data_type from information_schema.columns where table_name = 'verification_attempts'`);
    expect(res.rows.length).toBeGreaterThan(0);
    for (const r of res.rows) {
      expect(r.data_type).not.toBe('bytea');
      expect(String(r.column_name)).not.toMatch(/image|selfie|photo|key|url/);
    }
  });
});
