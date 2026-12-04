import request, { type Agent } from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { blocks, reports, swipes, User } from '../../src/db/schema';
import { loggedInAgent } from '../support/login';
import { completeProfile } from '../support/seed';
import { createTestApp, TestApp } from '../support/test-app';

describe('blocks and reports', () => {
  let ta: TestApp;
  let kev: Agent;
  let ana: Agent;
  let kevUser: User;
  let anaUser: User;

  beforeEach(async () => {
    ta = await createTestApp();
    kev = await loggedInAgent(ta);
    kevUser = await completeProfile(ta.t.db, 'x-1');
    ta.x.profile = { ...ta.x.profile, id: 'x-ana', username: 'ana_x', name: 'Ana' };
    ana = await loggedInAgent(ta);
    anaUser = await completeProfile(ta.t.db, 'x-ana', { gender: 'woman', interestedIn: ['man'], birthdate: '2001-03-10' });
  });

  afterEach(async () => {
    await ta.close();
  });

  const deckIds = async (a: Agent) => ((await a.get('/api/deck')).body.cards as { id: string }[]).map((c) => c.id);

  it('hides both people from each other after a block', async () => {
    expect(await deckIds(ana)).toEqual([kevUser.id]);
    expect((await kev.post('/api/blocks').send({ targetId: anaUser.id })).status).toBe(204);
    expect(await deckIds(kev)).toEqual([]);
    expect(await deckIds(ana)).toEqual([]);
    const res = await ana.post('/api/swipes').send({ targetId: kevUser.id, direction: 'like' });
    expect(res.status).toBe(404);
  });

  it('undoes an existing match for both', async () => {
    await ta.t.db.insert(swipes).values({ swiperId: anaUser.id, swipedId: kevUser.id, direction: 'like' });
    await kev.post('/api/swipes').send({ targetId: anaUser.id, direction: 'like' });
    expect((await ana.get('/api/matches')).body).toHaveLength(1);
    await ana.post('/api/blocks').send({ targetId: kevUser.id });
    expect((await kev.get('/api/matches')).body).toEqual([]);
    expect((await ana.get('/api/matches')).body).toEqual([]);
  });

  it('is idempotent', async () => {
    expect((await kev.post('/api/blocks').send({ targetId: anaUser.id })).status).toBe(204);
    expect((await kev.post('/api/blocks').send({ targetId: anaUser.id })).status).toBe(204);
  });

  it('reports and blocks in one go', async () => {
    const res = await kev.post('/api/reports').send({ targetId: anaUser.id, reason: 'fake_profile', comment: 'fotos robadas' });
    expect(res.status).toBe(201);
    expect(res.body.id).toEqual(expect.any(String));
    const [report] = await ta.t.db.select().from(reports);
    expect(report).toMatchObject({ reporterId: kevUser.id, reportedId: anaUser.id, reason: 'fake_profile', comment: 'fotos robadas', status: 'open' });
    expect(await ta.t.db.select().from(blocks)).toHaveLength(1);
  });

  it('rejects an invalid reason', async () => {
    expect((await kev.post('/api/reports').send({ targetId: anaUser.id, reason: 'ugly' })).status).toBe(400);
  });

  it('answers 404 for myself or unknown people', async () => {
    expect((await kev.post('/api/reports').send({ targetId: kevUser.id, reason: 'spam' })).status).toBe(404);
    expect((await kev.post('/api/blocks').send({ targetId: '00000000-0000-4000-8000-000000000000' })).status).toBe(404);
  });

  it('requires a session', async () => {
    expect((await request(ta.app.getHttpServer()).post('/api/blocks').send({})).status).toBe(401);
  });
});
