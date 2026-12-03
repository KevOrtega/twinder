import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { join } from 'node:path';
import type { Database } from '../../src/db/db';
import * as schema from '../../src/db/schema';

export interface TestDb {
  db: Database;
  close(): Promise<void>;
}

/** In-memory Postgres (PGlite + pgvector) with all migrations applied. */
export async function createTestDb(): Promise<TestDb> {
  const client = new PGlite({ extensions: { vector } });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: join(__dirname, '../../drizzle') });
  return { db: db as unknown as Database, close: () => client.close() };
}
