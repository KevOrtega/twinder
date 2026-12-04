import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type * as schema from './schema';

/**
 * Runtime uses node-postgres. Tests use PGlite, which is query-compatible
 * (both return `{ rows }` from `execute`), cast to this type in test-db.ts.
 */
export type Database = NodePgDatabase<typeof schema>;

/** Injection token for the Database. */
export const DB = Symbol('DB');
