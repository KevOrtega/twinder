import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, TestApp } from './support/test-app';

describe('GET /api/health', () => {
  let ta: TestApp;

  beforeAll(async () => {
    ta = await createTestApp();
  });

  afterAll(async () => {
    await ta.close();
  });

  it('responds 200 with status ok', async () => {
    const res = await request(ta.app.getHttpServer()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
