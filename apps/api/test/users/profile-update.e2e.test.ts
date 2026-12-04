import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { users } from '../../src/db/schema';
import { loggedInAgent } from '../support/login';
import { createTestApp, TestApp } from '../support/test-app';

const validProfile = {
  birthdate: '1995-05-20',
  gender: 'man',
  interestedIn: ['woman', 'nonbinary'],
  bio: '  hola  ',
  maxDistanceKm: 30,
  ageMin: 25,
  ageMax: 35,
  location: { cityId: 'caba' },
};

describe('PATCH /api/me', () => {
  let ta: TestApp;

  beforeEach(async () => {
    ta = await createTestApp();
  });

  afterEach(async () => {
    await ta.close();
  });

  it('saves a valid profile and returns it', async () => {
    const agent = await loggedInAgent(ta);
    const res = await agent.patch('/api/me').send(validProfile);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      birthdate: '1995-05-20',
      gender: 'man',
      interestedIn: ['woman', 'nonbinary'],
      bio: 'hola',
      maxDistanceKm: 30,
      ageMin: 25,
      ageMax: 35,
      city: 'Ciudad Autónoma de Buenos Aires',
      profileComplete: false, // no photos yet
    });
    expect((await agent.get('/api/me')).body.bio).toBe('hola');
  });

  it('rounds coordinates and stores the nearest city', async () => {
    const agent = await loggedInAgent(ta);
    await agent.patch('/api/me').send({ location: { lat: -34.603722, lng: -58.381592 } }).expect(200);
    const [u] = await ta.t.db.select().from(users);
    expect(u.lat).toBe(-34.6);
    expect(u.lng).toBe(-58.38);
    expect(u.city).toBe('Ciudad Autónoma de Buenos Aires');
  });

  it('stores the chosen city with its coordinates', async () => {
    const agent = await loggedInAgent(ta);
    await agent.patch('/api/me').send({ location: { cityId: 'cordoba' } }).expect(200);
    const [u] = await ta.t.db.select().from(users);
    expect(u).toMatchObject({ city: 'Córdoba', lat: -31.42, lng: -64.18 });
  });

  it('rejects someone under 18', async () => {
    const agent = await loggedInAgent(ta);
    const seventeen = `${new Date().getFullYear() - 17}-01-01`;
    const res = await agent.patch('/api/me').send({ birthdate: seventeen });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('validation');
    expect(res.body.issues.map((i: { path: string[] }) => i.path[0])).toContain('birthdate');
  });

  it('does not let anyone edit their own elo', async () => {
    const agent = await loggedInAgent(ta);
    const res = await agent.patch('/api/me').send({ elo: 3000 });
    expect(res.status).toBe(400);
    const [u] = await ta.t.db.select().from(users);
    expect(u.elo).toBe(1000);
  });

  it('checks the age range against the stored values on partial updates', async () => {
    const agent = await loggedInAgent(ta);
    await agent.patch('/api/me').send({ ageMin: 25, ageMax: 30 }).expect(200);
    const res = await agent.patch('/api/me').send({ ageMin: 50 });
    expect(res.status).toBe(400);
    expect(res.body.issues[0].path).toEqual(['ageMin']);
    const [u] = await ta.t.db.select().from(users);
    expect(u).toMatchObject({ ageMin: 25, ageMax: 30 });
  });

  it('requires a session', async () => {
    const { default: request } = await import('supertest');
    expect((await request(ta.app.getHttpServer()).patch('/api/me').send({ bio: 'x' })).status).toBe(401);
  });
});

describe('PATCH /api/me/elo-visibility', () => {
  let ta: TestApp;

  beforeEach(async () => {
    ta = await createTestApp();
  });

  afterEach(async () => {
    await ta.close();
  });

  it('makes the elo public', async () => {
    const agent = await loggedInAgent(ta);
    const res = await agent.patch('/api/me/elo-visibility').send({ public: true });
    expect(res.status).toBe(200);
    expect(res.body.eloPublic).toBe(true);
  });

  it('rejects a non-boolean value', async () => {
    const agent = await loggedInAgent(ta);
    expect((await agent.patch('/api/me/elo-visibility').send({ public: 'yes' })).status).toBe(400);
  });
});
