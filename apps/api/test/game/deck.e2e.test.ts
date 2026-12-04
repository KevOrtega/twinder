import { eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { swipes, users } from '../../src/db/schema';
import { loggedInAgent } from '../support/login';
import { completeProfile, seedUser } from '../support/seed';
import { createTestApp, TestApp } from '../support/test-app';

const woman = { gender: 'woman' as const, interestedIn: ['man' as const], birthdate: '2001-03-10' };

describe('GET /api/deck', () => {
  let ta: TestApp;
  let agent: Agent;
  let meId: string;

  beforeEach(async () => {
    ta = await createTestApp();
    agent = await loggedInAgent(ta);
    meId = (await completeProfile(ta.t.db, 'x-1')).id;
  });

  afterEach(async () => {
    await ta.close();
  });

  const deckIds = async () => {
    const res = await agent.get('/api/deck');
    expect(res.status).toBe(200);
    return (res.body.cards as { id: string }[]).map((c) => c.id);
  };

  it('shows a compatible woman nearby', async () => {
    const ana = await seedUser(ta.t.db, { ...woman, xName: 'Ana' });
    const res = await agent.get('/api/deck');
    expect(res.body.cards).toHaveLength(1);
    const card = res.body.cards[0];
    expect(card).toMatchObject({ id: ana.id, name: 'Ana', distanceKm: 1, verified: false, elo: null, photos: [{ url: `fake://photos/${ana.id}/1.webp`, verified: false }] });
    expect(card.age).toBeGreaterThanOrEqual(25);
  });

  it('never includes the X username in a card', async () => {
    const ana = await seedUser(ta.t.db, woman);
    const res = await agent.get('/api/deck');
    expect(JSON.stringify(res.body.cards[0])).not.toContain(ana.xUsername);
  });

  it('hides a woman who is not looking for men', async () => {
    await seedUser(ta.t.db, { ...woman, interestedIn: ['woman'] });
    expect(await deckIds()).toEqual([]);
  });

  it('hides someone out of distance', async () => {
    await seedUser(ta.t.db, { ...woman, lat: -31.42, lng: -64.18, city: 'Córdoba' });
    expect(await deckIds()).toEqual([]);
  });

  it('respects the other side max distance', async () => {
    await seedUser(ta.t.db, { ...woman, lat: -34.92, lng: -57.95, maxDistanceKm: 10, city: 'La Plata' });
    await ta.t.db.update(users).set({ maxDistanceKm: 200 }).where(eq(users.id, meId));
    expect(await deckIds()).toEqual([]);
  });

  it('hides someone whose age range does not include me', async () => {
    await seedUser(ta.t.db, { ...woman, ageMax: 25 });
    expect(await deckIds()).toEqual([]);
  });

  it('hides someone outside my age range', async () => {
    await seedUser(ta.t.db, woman);
    await ta.t.db.update(users).set({ ageMax: 22 }).where(eq(users.id, meId));
    expect(await deckIds()).toEqual([]);
  });

  it('hides someone without approved photos', async () => {
    await seedUser(ta.t.db, { ...woman, photos: 0 });
    expect(await deckIds()).toEqual([]);
  });

  it('hides suspended users', async () => {
    await seedUser(ta.t.db, { ...woman, status: 'suspended' });
    expect(await deckIds()).toEqual([]);
  });

  it('hides someone I already swiped', async () => {
    const ana = await seedUser(ta.t.db, woman);
    await ta.t.db.insert(swipes).values({ swiperId: meId, swipedId: ana.id, direction: 'pass' });
    expect(await deckIds()).toEqual([]);
  });

  it('shows the elo only when it is public', async () => {
    const pub = await seedUser(ta.t.db, { ...woman, elo: 1100, eloPublic: true });
    const priv = await seedUser(ta.t.db, { ...woman, elo: 1000 });
    const res = await agent.get('/api/deck');
    const byId = Object.fromEntries(res.body.cards.map((c: { id: string; elo: number | null }) => [c.id, c.elo]));
    expect(byId).toEqual({ [pub.id]: 1100, [priv.id]: null });
  });

  it('respects the limit', async () => {
    for (let i = 0; i < 3; i++) await seedUser(ta.t.db, woman);
    const res = await agent.get('/api/deck?limit=2');
    expect(res.body.cards).toHaveLength(2);
    expect((await agent.get('/api/deck?limit=50')).status).toBe(400);
  });

  it('answers 409 profile_incomplete when my profile is incomplete', async () => {
    await ta.t.db.update(users).set({ gender: null }).where(eq(users.id, meId));
    const res = await agent.get('/api/deck');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'profile_incomplete' });
  });

  it('roasts an empty deck once per cooldown', async () => {
    const first = await agent.get('/api/deck');
    expect(first.body).toMatchObject({ cards: [], roast: { id: 'deck_empty' } });
    const second = await agent.get('/api/deck');
    expect(second.body.roast).toBeNull();
  });

  it('requires a session', async () => {
    const { default: request } = await import('supertest');
    expect((await request(ta.app.getHttpServer()).get('/api/deck')).status).toBe(401);
  });
});
