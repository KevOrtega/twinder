import { Env, loadEnv } from '../../src/config/env';

export function testEnv(overrides: Record<string, string> = {}): Env {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://unused',
    SESSION_SECRET: 's'.repeat(32),
    WEB_ORIGIN: 'http://localhost:5173',
    X_CLIENT_ID: 'client-id',
    X_CLIENT_SECRET: 'client-secret',
    ADMIN_X_USER_IDS: '',
    S3_ENDPOINT: 'http://localhost:9000',
    S3_REGION: 'auto',
    S3_BUCKET: 'twinder',
    S3_ACCESS_KEY_ID: 'key',
    S3_SECRET_ACCESS_KEY: 'secret',
    ...overrides,
  });
}
