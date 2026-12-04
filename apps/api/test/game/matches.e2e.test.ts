import type { Agent } from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { swipes, User } from '../../src/db/schema';
import { loggedInAgent } from '../support/login';
import { completeProfile, seedUser } from '../support/seed';
import { createTestApp, TestApp } from '../support/test-app';

describe('matches', () => {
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
    anaUser = await completeProfile(ta.t.db, 'x-ana', {
      gender: 'woman',
      interestedIn: ['man'],
      birthdate: '2001-03-10',
    });
    await ta.t.db.insert(swipes).values({ swiperId: anaUser.id, swipedId: kevUser.id, direction: 'like' });
    const res = await kev.post('/api/swipes').send({ targetId: anaUser.id, direction: 'like' });
    expect(res.body.match).not.toBeNull();
  });

  afterEach(async () => {
    await ta.close();
  });

  it('lists the match on both sides with the other X username', async () => {
    const mine = await kev.get('/api/matches');
    expect(mine.status).toBe(200);
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0]).toMatchObject({ userId: anaUser.id, xUsername: 'ana_x', name: 'Ana' });
    const hers = await ana.get('/api/matches');
    expect(hers.body[0]).toMatchObject({ xUsername: 'kev' });
  });

  it('hides an unmatched pair from both sides and from the deck', async () => {
    const [m] = (await kev.get('/api/matches')).body;
    expect((await kev.delete(`/api/matches/${m.id}`)).status).toBe(204);
    expect((await kev.get('/api/matches')).body).toEqual([]);
    expect((await ana.get('/api/matches')).body).toEqual([]);
    expect((await ana.get('/api/deck')).body.cards).toEqual([]);
    expect((await kev.get('/api/deck')).body.cards).toEqual([]);
  });

  it('answers 404 when a third person tries to unmatch', async () => {
    const [m] = (await kev.get('/api/matches')).body;
    await seedUser(ta.t.db);
    ta.x.profile = { ...ta.x.profile, id: 'x-intruder', username: 'intruder' };
    const intruder = await loggedInAgent(ta);
    expect((await intruder.delete(`/api/matches/${m.id}`)).status).toBe(404);
    expect((await kev.get('/api/matches')).body).toHaveLength(1);
  });
});
