import sharp from 'sharp';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { shares, users } from '../../src/db/schema';
import { createTestApp, TestApp } from '../support/test-app';

describe('public share page', () => {
  let ta: TestApp;
  let server: ReturnType<TestApp['app']['getHttpServer']>;

  beforeEach(async () => {
    ta = await createTestApp();
    server = ta.app.getHttpServer();
    const [u] = await ta.t.db.insert(users).values({ xUserId: 'x-9', xUsername: 'secret_handle', xName: 'Nombre Secreto' }).returning();
    await ta.t.db.insert(shares).values([
      { id: 'abcDEF1234', userId: u.id, kind: 'roast', roastId: 'bio_empty', text: 'Twinder me dijo: «bio en blanco, aura en negativo»' },
      { id: 'evil000000', userId: u.id, kind: 'roast', roastId: 'bio_empty', text: 'x <script>"& y' },
    ]);
  });

  afterEach(async () => {
    await ta.close();
  });

  it('serves the Open Graph card', async () => {
    const res = await request(server).get('/s/abcDEF1234');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('content="http://localhost:5173/s/abcDEF1234/og.png"');
    expect(res.text).toContain('content="summary_large_image"');
    expect(res.text).toContain('bio en blanco, aura en negativo');
  });

  it('never shows who shared it', async () => {
    const res = await request(server).get('/s/abcDEF1234');
    expect(res.text).not.toContain('secret_handle');
    expect(res.text).not.toContain('Nombre Secreto');
  });

  it('escapes the text', async () => {
    const res = await request(server).get('/s/evil000000');
    expect(res.text).toContain('x &lt;script&gt;&quot;&amp; y');
    expect(res.text).not.toContain('<script>');
  });

  it('serves an immutable 1200x630 PNG', async () => {
    const res = await request(server).get('/s/abcDEF1234/og.png').buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    const meta = await sharp(res.body as Buffer).metadata();
    expect([meta.width, meta.height]).toEqual([1200, 630]);
  });

  it('answers 404 for unknown shares', async () => {
    expect((await request(server).get('/s/nope000000')).status).toBe(404);
    expect((await request(server).get('/s/nope000000/og.png')).status).toBe(404);
  });

  it('keeps the api prefix working', async () => {
    expect((await request(server).get('/api/health')).status).toBe(200);
    expect((await request(server).get('/health')).status).toBe(404);
  });
});
