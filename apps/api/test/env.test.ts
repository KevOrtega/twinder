import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';

const valid = {
  DATABASE_URL: 'postgres://twinder:twinder@localhost:5432/twinder',
  SESSION_SECRET: 'x'.repeat(32),
  WEB_ORIGIN: 'http://localhost:5173',
  X_CLIENT_ID: 'client',
  X_CLIENT_SECRET: 'secret',
  ADMIN_X_USER_IDS: '',
  S3_ENDPOINT: 'http://localhost:9000',
  S3_REGION: 'auto',
  S3_BUCKET: 'twinder',
  S3_ACCESS_KEY_ID: 'key',
  S3_SECRET_ACCESS_KEY: 'secret',
};

describe('loadEnv', () => {
  it('lists the missing variables', () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL[\s\S]*X_CLIENT_ID|X_CLIENT_ID[\s\S]*DATABASE_URL/);
  });

  it('splits ADMIN_X_USER_IDS on commas and trims', () => {
    expect(loadEnv({ ...valid, ADMIN_X_USER_IDS: '1, 2' }).ADMIN_X_USER_IDS).toEqual(['1', '2']);
  });

  it('treats empty AWS variables as unset', () => {
    const env = loadEnv({ ...valid, AWS_REGION: '', AWS_ACCESS_KEY_ID: '', AWS_SECRET_ACCESS_KEY: '' });
    expect(env.AWS_REGION).toBeUndefined();
  });

  it('treats an empty ADMIN_X_USER_IDS as no admins', () => {
    expect(loadEnv(valid).ADMIN_X_USER_IDS).toEqual([]);
  });

  it('uses path-style S3 URLs by default (local S3 mock)', () => {
    expect(loadEnv(valid).S3_FORCE_PATH_STYLE).toBe(true);
  });

  it('switches to virtual-hosted S3 URLs with S3_FORCE_PATH_STYLE=false (Railway buckets)', () => {
    expect(loadEnv({ ...valid, S3_FORCE_PATH_STYLE: 'false' }).S3_FORCE_PATH_STYLE).toBe(false);
  });

  it('rejects an S3_FORCE_PATH_STYLE that is not true or false', () => {
    expect(() => loadEnv({ ...valid, S3_FORCE_PATH_STYLE: 'nope' })).toThrow(/S3_FORCE_PATH_STYLE/);
  });

  it('rejects a SESSION_SECRET shorter than 32 chars', () => {
    expect(() => loadEnv({ ...valid, SESSION_SECRET: 'short' })).toThrow(/SESSION_SECRET/);
  });
});
