import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { XOAuthClient } from '../../src/auth/x-oauth.client';
import { ENV } from '../../src/config/env';
import { configureApp } from '../../src/configure-app';
import { DB } from '../../src/db/db';
import { MODERATION, ModerationService } from '../../src/photos/moderation.service';
import { STORAGE } from '../../src/photos/storage.service';
import { FETCH } from '../../src/auth/x-oauth.client';
import { FakeStorage } from './fake-storage';
import { testEnv } from './env';
import { FakeXClient } from './fake-x';
import { createTestDb, TestDb } from './test-db';

export interface TestApp {
  app: INestApplication;
  t: TestDb;
  x: FakeXClient;
  storage: FakeStorage;
  moderation: { result: 'approved' | 'rejected' };
  /** Responses for outgoing fetches (X profile image downloads), by URL. */
  remote: Map<string, Buffer>;
  close(): Promise<void>;
}

export async function createTestApp(envOverrides: Record<string, string> = {}): Promise<TestApp> {
  const t = await createTestDb();
  const x = new FakeXClient();
  const storage = new FakeStorage();
  const moderation = { result: 'approved' as 'approved' | 'rejected' };
  const moderationService: ModerationService = { review: async () => moderation.result };
  const remote = new Map<string, Buffer>();
  const fakeFetch = (async (url: string | URL) => {
    const body = remote.get(String(url));
    return body ? new Response(new Uint8Array(body)) : new Response('not found', { status: 404 });
  }) as typeof fetch;
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ENV)
    .useValue(testEnv(envOverrides))
    .overrideProvider(DB)
    .useValue(t.db)
    .overrideProvider(XOAuthClient)
    .useValue(x)
    .overrideProvider(STORAGE)
    .useValue(storage)
    .overrideProvider(MODERATION)
    .useValue(moderationService)
    .overrideProvider(FETCH)
    .useValue(fakeFetch)
    .compile();
  const app = configureApp(moduleRef.createNestApplication());
  await app.init();
  return {
    app,
    t,
    x,
    storage,
    moderation,
    remote,
    close: async () => {
      await app.close();
      await t.close();
    },
  };
}
