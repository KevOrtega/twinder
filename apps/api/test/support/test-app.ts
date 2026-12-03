import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { XOAuthClient } from '../../src/auth/x-oauth.client';
import { ENV } from '../../src/config/env';
import { configureApp } from '../../src/configure-app';
import { DB } from '../../src/db/db';
import { testEnv } from './env';
import { FakeXClient } from './fake-x';
import { createTestDb, TestDb } from './test-db';

export interface TestApp {
  app: INestApplication;
  t: TestDb;
  x: FakeXClient;
  close(): Promise<void>;
}

export async function createTestApp(envOverrides: Record<string, string> = {}): Promise<TestApp> {
  const t = await createTestDb();
  const x = new FakeXClient();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ENV)
    .useValue(testEnv(envOverrides))
    .overrideProvider(DB)
    .useValue(t.db)
    .overrideProvider(XOAuthClient)
    .useValue(x)
    .compile();
  const app = configureApp(moduleRef.createNestApplication());
  await app.init();
  return {
    app,
    t,
    x,
    close: async () => {
      await app.close();
      await t.close();
    },
  };
}
