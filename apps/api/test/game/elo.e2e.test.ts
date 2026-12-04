import type { Agent } from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EloEvent, User } from '../../src/db/schema';
import { profileRoasts } from '../../src/game/profile-roasts';
import { loggedInAgent } from '../support/login';
import { completeProfile, seedUser } from '../support/seed';
import { createTestApp, TestApp } from '../support/test-app';

describe('GET /api/me/elo', () => {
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

  it('shows the history with only the counterpart elo', async () => {
    const fan = await seedUser(ta.t.db, {
      gender: 'woman',
      interestedIn: ['man'],
      birthdate: '2001-03-10',
      elo: 1340,
      xUserId: 'x-fan',
    });
    ta.x.profile = { ...ta.x.profile, id: 'x-fan', username: 'fan' };
    const fanAgent = await loggedInAgent(ta);
    await fanAgent.post('/api/swipes').send({ targetId: me.id, direction: 'like' });

    const res = await agent.get('/api/me/elo');
    expect(res.status).toBe(200);
    expect(res.body.elo).toBeGreaterThan(1000);
    expect(res.body.isPublic).toBe(false);
    expect(res.body.history).toHaveLength(1);
    expect(res.body.history[0]).toMatchObject({ counterpartElo: 1340, reason: 'like_received' });
    expect(Object.keys(res.body.history[0]).sort()).toEqual(['at', 'counterpartElo', 'delta', 'eloAfter', 'reason']);
    expect(JSON.stringify(res.body)).not.toContain(fan.id);
  });

  it('reports my selectivity and profile roasts', async () => {
    const res = await agent.get('/api/me/elo');
    expect(res.body.selectivity).toEqual({ likeRate: 0, swipes: 0, penalized: false });
    const ids = res.body.roasts.map((r: { id: string }) => r.id);
    expect(ids).toContain('single_photo');
    expect(ids).toContain('not_verified');
  });
});

describe('profileRoasts', () => {
  const user = (over: Partial<User> = {}) =>
    ({ bio: 'hola', verifiedAt: new Date(), eloPublic: false, ...over }) as User;
  const events = (reasons: EloEvent['reason'][]) => reasons.map((reason) => ({ reason }) as EloEvent);

  it('roasts a blank bio', () => {
    expect(profileRoasts(user({ bio: '   ' }), 2, [])).toContain('bio_empty');
  });

  it('does not roast two photos', () => {
    expect(profileRoasts(user(), 2, [])).not.toContain('single_photo');
  });

  it('roasts 10 passes in a row', () => {
    expect(profileRoasts(user(), 2, events(Array(10).fill('pass_received')))).toContain('pass_streak');
  });

  it('does not roast 9 passes and a like', () => {
    const mixed = events([...Array(9).fill('pass_received'), 'like_received']);
    expect(profileRoasts(user(), 2, mixed)).not.toContain('pass_streak');
  });

  it('roasts a public elo and a missing verification', () => {
    expect(profileRoasts(user({ eloPublic: true, verifiedAt: null }), 2, [])).toEqual(['not_verified', 'elo_public']);
  });
});
