import { eq } from 'drizzle-orm';
import request, { type Agent } from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eloEvents, matches, swipes, User, users } from '../../src/db/schema';
import { loggedInAgent } from '../support/login';
import { completeProfile, seedUser } from '../support/seed';
import { createTestApp, TestApp } from '../support/test-app';

const woman = { gender: 'woman' as const, interestedIn: ['man' as const], birthdate: '2001-03-10' };

describe('POST /api/swipes', () => {
  let ta: TestApp;
  let agent: Agent;
  let me: User;

  beforeEach(async () => {
    ta = await createTestApp();
    agent = await loggedInAgent(ta);
    me = await completeProfile(ta.t.db, 'x-1');
  });

  afterEach(async () => {
    await ta.close();
  });

  const swipe = (targetId: string, direction: string) =>
    agent.post('/api/swipes').send({ targetId, direction });
  const eloOf = async (id: string) =>
    (await ta.t.db.select().from(users).where(eq(users.id, id)))[0].elo;

  it('raises the target elo on a like and records the event', async () => {
    const ana = await seedUser(ta.t.db, woman);
    const res = await swipe(ana.id, 'like');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ match: null, roast: null });
    expect(await eloOf(ana.id)).toBe(1016);
    const [event] = await ta.t.db.select().from(eloEvents).where(eq(eloEvents.userId, ana.id));
    expect(event).toMatchObject({ delta: 16, eloAfter: 1016, reason: 'like_received', counterpartElo: 1000 });
  });

  it('lowers the target elo on a pass and leaves the swiper elo alone', async () => {
    const ana = await seedUser(ta.t.db, woman);
    await swipe(ana.id, 'pass');
    expect(await eloOf(ana.id)).toBe(984);
    expect(await eloOf(me.id)).toBe(1000);
  });

  it('creates one match on a reciprocal like and reveals the X username', async () => {
    const ana = await seedUser(ta.t.db, { ...woman, xName: 'Ana', xUsername: 'ana_x' });
    await ta.t.db.insert(swipes).values({ swiperId: ana.id, swipedId: me.id, direction: 'like' });
    const res = await swipe(ana.id, 'like');
    expect(res.body.match).toMatchObject({ xUsername: 'ana_x', name: 'Ana', photoUrl: `fake://photos/${ana.id}/1.webp` });
    expect(await ta.t.db.select().from(matches)).toHaveLength(1);
  });

  it('creates exactly one match when both like at the same time', async () => {
    const ana = await seedUser(ta.t.db, { ...woman, xUserId: 'x-ana' });
    ta.x.profile = { ...ta.x.profile, id: 'x-ana', username: 'ana' };
    const anaAgent = await loggedInAgent(ta);
    const [r1, r2] = await Promise.all([
      swipe(ana.id, 'like'),
      anaAgent.post('/api/swipes').send({ targetId: me.id, direction: 'like' }),
    ]);
    expect([r1.status, r2.status]).toEqual([200, 200]);
    expect(await ta.t.db.select().from(matches)).toHaveLength(1);
    expect([r1.body.match, r2.body.match].filter(Boolean).length).toBeGreaterThanOrEqual(1);
  });

  it('rejects a repeated swipe without touching the elo', async () => {
    const ana = await seedUser(ta.t.db, woman);
    await swipe(ana.id, 'like');
    const res = await swipe(ana.id, 'pass');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'already_swiped' });
    expect(await eloOf(ana.id)).toBe(1016);
  });

  it('answers 404 for myself, unknown and suspended targets', async () => {
    const suspended = await seedUser(ta.t.db, { ...woman, status: 'suspended' });
    for (const id of [me.id, '00000000-0000-4000-8000-000000000000', suspended.id]) {
      const res = await swipe(id, 'like');
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: 'not_found' });
    }
    expect(await eloOf(suspended.id)).toBe(1000);
  });

  it('roasts liking everything once per cooldown', async () => {
    const targets = [];
    for (let i = 0; i < 21; i++) targets.push(await seedUser(ta.t.db, woman));
    const roasts = [];
    for (const t of targets) roasts.push((await swipe(t.id, 'like')).body.roast?.id ?? null);
    expect(roasts.slice(0, 19).every((r) => r === null)).toBe(true);
    expect(roasts[19]).toBe('like_rate_high');
    expect(roasts[20]).toBeNull();
  });

  it('answers 404 for someone outside my deck filters without touching their elo', async () => {
    const notIntoMen = await seedUser(ta.t.db, { ...woman, interestedIn: ['woman'] });
    const far = await seedUser(ta.t.db, { ...woman, lat: -31.42, lng: -64.18, city: 'Córdoba' });
    for (const t of [notIntoMen, far]) {
      const res = await swipe(t.id, 'like');
      expect(res.status).toBe(404);
      expect(await eloOf(t.id)).toBe(1000);
    }
  });

  it('rejects an invalid body', async () => {
    const ana = await seedUser(ta.t.db, woman);
    expect((await swipe(ana.id, 'superlike')).status).toBe(400);
    expect((await swipe('nope', 'like')).status).toBe(400);
  });

  it('answers 409 profile_incomplete when my profile is incomplete', async () => {
    const ana = await seedUser(ta.t.db, woman);
    await ta.t.db.update(users).set({ birthdate: null }).where(eq(users.id, me.id));
    const res = await swipe(ana.id, 'like');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'profile_incomplete' });
  });

  it('requires a session', async () => {
    expect((await request(ta.app.getHttpServer()).post('/api/swipes').send({})).status).toBe(401);
  });
});
