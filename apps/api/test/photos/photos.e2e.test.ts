import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { photos, users } from '../../src/db/schema';
import { jpegWithExif, smallPng } from '../support/images';
import { loggedInAgent } from '../support/login';
import { createTestApp, TestApp } from '../support/test-app';

type Agent = Awaited<ReturnType<typeof loggedInAgent>>;

async function upload(agent: Agent, body?: Buffer, name = 'foto.jpg') {
  return agent.post('/api/me/photos').attach('file', body ?? (await smallPng()), name);
}

async function completeProfile(agent: Agent) {
  await agent
    .patch('/api/me')
    .send({ birthdate: '1995-05-20', gender: 'man', interestedIn: ['woman'], location: { cityId: 'caba' } })
    .expect(200);
}

describe('photos', () => {
  let ta: TestApp;
  let agent: Agent;

  beforeEach(async () => {
    ta = await createTestApp();
    agent = await loggedInAgent(ta);
  });

  afterEach(async () => {
    await ta.close();
  });

  it('uploads a JPEG into position 1 as a stripped WebP', async () => {
    const res = await upload(agent, await jpegWithExif(), 'foto.jpg');
    expect(res.status).toBe(201);
    expect(res.body.photos).toHaveLength(1);
    expect(res.body.photos[0]).toMatchObject({ position: 1, url: expect.stringMatching(/^fake:\/\/photos\/.+\.webp$/) });
    const [stored] = [...ta.storage.objects.values()];
    expect(stored.contentType).toBe('image/webp');
  });

  it('completes the profile once the first photo is in', async () => {
    await completeProfile(agent);
    const res = await upload(agent);
    expect(res.body.profileComplete).toBe(true);
  });

  it('rejects a text file renamed to .jpg with 415', async () => {
    const res = await upload(agent, Buffer.from('no soy una foto'), 'trucho.jpg');
    expect(res.status).toBe(415);
    expect(ta.storage.objects.size).toBe(0);
  });

  it('rejects files over 10 MB with 413', async () => {
    const res = await upload(agent, Buffer.alloc(10 * 1024 * 1024 + 1), 'enorme.jpg');
    expect(res.status).toBe(413);
  });

  it('rejects a seventh photo with 409 max_photos', async () => {
    for (let i = 0; i < 6; i++) expect((await upload(agent)).status).toBe(201);
    const res = await upload(agent);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('max_photos');
  });

  it('does not delete the only photo of a complete profile', async () => {
    await completeProfile(agent);
    const { body } = await upload(agent);
    const res = await agent.delete(`/api/me/photos/${body.photos[0].id}`);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('last_photo');
  });

  it('compacts positions after deleting a photo', async () => {
    for (let i = 0; i < 3; i++) await upload(agent);
    const before = (await agent.get('/api/me')).body.photos;
    const res = await agent.delete(`/api/me/photos/${before[1].id}`);
    expect(res.status).toBe(200);
    expect(res.body.photos.map((p: { position: number }) => p.position)).toEqual([1, 2]);
    expect(res.body.photos.map((p: { id: string }) => p.id)).toEqual([before[0].id, before[2].id]);
    expect(ta.storage.objects.size).toBe(2);
  });

  it('reorders photos', async () => {
    for (let i = 0; i < 2; i++) await upload(agent);
    const [a, b] = (await agent.get('/api/me')).body.photos;
    const res = await agent.patch('/api/me/photos/order').send({ ids: [b.id, a.id] });
    expect(res.status).toBe(200);
    expect(res.body.photos.map((p: { id: string }) => p.id)).toEqual([b.id, a.id]);
  });

  it('rejects an order that is not a permutation of the user photos', async () => {
    await upload(agent);
    const [a] = (await agent.get('/api/me')).body.photos;
    expect((await agent.patch('/api/me/photos/order').send({ ids: [a.id, a.id] })).status).toBe(400);
    expect(
      (await agent.patch('/api/me/photos/order').send({ ids: ['00000000-0000-0000-0000-000000000000'] })).status,
    ).toBe(400);
  });

  it('cannot delete another user photo', async () => {
    await upload(agent);
    const [mine] = (await agent.get('/api/me')).body.photos;
    ta.x.profile = { ...ta.x.profile, id: 'x-2', username: 'otro' };
    const other = await loggedInAgent(ta);
    expect((await other.delete(`/api/me/photos/${mine.id}`)).status).toBe(404);
  });

  it('imports the 400x400 version of the X profile photo', async () => {
    ta.remote.set('https://pbs.twimg.com/profile_images/1/a_400x400.jpg', await jpegWithExif(400, 400));
    const res = await agent.post('/api/me/photos/import-x');
    expect(res.status).toBe(201);
    expect(res.body.photos).toHaveLength(1);
  });

  it('answers 404 no_x_photo when the user has no X photo', async () => {
    await ta.t.db.update(users).set({ xProfileImageUrl: null });
    const res = await agent.post('/api/me/photos/import-x');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('no_x_photo');
  });

  it('rejects photos refused by moderation with 422 and stores nothing', async () => {
    ta.moderation.result = 'rejected';
    const res = await upload(agent);
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('photo_rejected');
    expect(await ta.t.db.select().from(photos)).toHaveLength(0);
    expect(ta.storage.objects.size).toBe(0);
  });

  it('rate limits uploads to 20 per hour per user', async () => {
    for (let i = 0; i < 20; i++) {
      const r = await upload(agent, Buffer.from('x'));
      expect(r.status).toBe(415);
    }
    expect((await upload(agent, Buffer.from('x'))).status).toBe(429);
  });

  it('requires a session', async () => {
    const res = await request(ta.app.getHttpServer()).post('/api/me/photos').attach('file', await smallPng(), 'a.png');
    expect(res.status).toBe(401);
  });

  const markVerified = async (photoId: string) => {
    await ta.t.db.update(photos).set({ verifiedAt: new Date() }).where(eq(photos.id, photoId));
    await ta.t.db.update(users).set({ verifiedAt: new Date() });
  };

  it('keeps the profile check when a new, unverified photo is uploaded', async () => {
    const first = (await upload(agent)).body.photos[0].id;
    await markVerified(first);
    const res = await upload(agent);
    expect(res.body.verified).toBe(true);
    expect(res.body.photos.map((p: { verified: boolean }) => p.verified)).toEqual([true, false]);
  });

  it('keeps the profile check when an unverified photo is deleted', async () => {
    await upload(agent);
    const res = await upload(agent);
    await markVerified(res.body.photos[0].id);
    const del = await agent.delete(`/api/me/photos/${res.body.photos[1].id}`);
    expect(del.body.verified).toBe(true);
  });

  it('drops the profile check when the last verified photo is deleted', async () => {
    await upload(agent);
    const res = await upload(agent);
    await markVerified(res.body.photos[1].id);
    const del = await agent.delete(`/api/me/photos/${res.body.photos[1].id}`);
    expect(del.status).toBe(200);
    expect(del.body.verified).toBe(false);
    const [u] = await ta.t.db.select().from(users).where(eq(users.xUserId, 'x-1'));
    expect(u.verifiedAt).toBeNull();
  });
});
