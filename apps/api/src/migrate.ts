import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { join } from 'node:path';
import { Pool } from 'pg';

/** Applies pending migrations. Runs before the API starts in production (see Dockerfile). */
async function main() {
  try {
    process.loadEnvFile();
  } catch {
    // no .env file: production uses real env vars
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await migrate(drizzle(pool), { migrationsFolder: join(__dirname, '../drizzle') });
    console.log('migrations applied');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('migration failed', err);
  process.exit(1);
});
