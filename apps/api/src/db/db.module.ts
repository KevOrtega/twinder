import { DynamicModule, Global, Inject, Injectable, Module, OnApplicationShutdown } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { ENV, Env } from '../config/env';
import { DB } from './db';
import * as schema from './schema';

const POOL = Symbol('PG_POOL');

@Injectable()
class PoolCloser implements OnApplicationShutdown {
  constructor(@Inject(POOL) private readonly pool: Pool) {}

  async onApplicationShutdown() {
    await this.pool.end();
  }
}

@Global()
@Module({})
export class DbModule {
  static forRoot(): DynamicModule {
    return {
      module: DbModule,
      providers: [
        { provide: POOL, inject: [ENV], useFactory: (env: Env) => new Pool({ connectionString: env.DATABASE_URL }) },
        { provide: DB, inject: [POOL], useFactory: (pool: Pool) => drizzle(pool, { schema }) },
        PoolCloser,
      ],
      exports: [DB],
    };
  }
}
