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
import { FACE_COMPARER, FaceComparer, FaceResult } from '../../src/verification/face-comparer';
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
  /** Scriptable face comparison: `queue` answers first (one per call), then `result`. Read `calls`. */
  faces: { result: FaceResult; queue: FaceResult[]; calls: number };
  close(): Promise<void>;
}

export interface TestAppOptions {
  /** Pass false to run without a face comparison provider. */
  faceComparer?: boolean;
}

export async function createTestApp(
  envOverrides: Record<string, string> = {},
  options: TestAppOptions = {},
): Promise<TestApp> {
  const t = await createTestDb();
  const x = new FakeXClient();
  const storage = new FakeStorage();
  const moderation = { result: 'approved' as 'approved' | 'rejected' };
  const moderationService: ModerationService = { review: async () => moderation.result };
  const remote = new Map<string, Buffer>();
  const faces = { result: 'match' as FaceResult, queue: [] as FaceResult[], calls: 0 };
  const fakeComparer: FaceComparer = {
    compare: async () => {
      faces.calls += 1;
      return faces.queue.shift() ?? faces.result;
    },
  };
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
    .overrideProvider(FACE_COMPARER)
    .useValue(options.faceComparer === false ? null : fakeComparer)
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
    faces,
    close: async () => {
      await app.close();
      await t.close();
    },
  };
}
