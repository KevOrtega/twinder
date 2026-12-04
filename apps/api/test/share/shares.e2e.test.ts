import { eq } from 'drizzle-orm';
import request, { type Agent } from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { shares, users } from '../../src/db/schema';
import { loggedInAgent } from '../support/login';
import { createTestApp, TestApp } from '../support/test-app';

describe('POST /api/shares', () => {
  let ta: TestApp;
  let agent: Agent;

  beforeEach(async () => {
    ta = await createTestApp();
    agent = await loggedInAgent(ta);
  });

  afterEach(async () => {
    await ta.close();
  });

  it('shares a roast', async () => {
    const res = await agent.post('/api/shares').send({ kind: 'roast', roastId: 'bio_empty' });
    expect(res.status).toBe(201);
    expect(res.body.id).toMatch(/^[A-Za-z0-9]{10}$/);
    expect(res.body.url).toBe(`http://localhost:5173/s/${res.body.id}`);
    expect(res.body.intentUrl).toContain(encodeURIComponent('bio en blanco, aura en negativo'));
    expect(res.body.intentUrl).toContain(encodeURIComponent(res.body.url));
  });

  it('refuses roasts that are not shareable', async () => {
    const res = await agent.post('/api/shares').send({ kind: 'roast', roastId: 'not_verified' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'not_shareable' });
  });

  it('snapshots the current elo', async () => {
    await ta.t.db.update(users).set({ elo: 1234 });
    const res = await agent.post('/api/shares').send({ kind: 'elo' });
    const [row] = await ta.t.db.select().from(shares).where(eq(shares.id, res.body.id));
    expect(row).toMatchObject({ kind: 'elo', elo: 1234, text: 'Mi elo en Twinder es 1234. ¿Y el tuyo?' });
  });

  it('requires a session', async () => {
    expect((await request(ta.app.getHttpServer()).post('/api/shares').send({ kind: 'elo' })).status).toBe(401);
  });
});
