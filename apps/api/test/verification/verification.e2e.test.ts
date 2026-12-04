import { count, eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { photos, users, verificationAttempts } from '../../src/db/schema';
import { smallPng } from '../support/images';
import { loggedInAgent } from '../support/login';
import { createTestApp, TestApp } from '../support/test-app';

async function verify(agent: Agent, consent = true) {
  const req = agent.post('/api/me/verification').attach('selfie', await smallPng(), 'selfie.png');
  return consent ? req.field('consent', 'true') : req;
}

describe('POST /api/me/verification', () => {
  let ta: TestApp;
  let agent: Agent;

  const setup = async (opts = {}) => {
    ta = await createTestApp({}, opts);
    agent = await loggedInAgent(ta);
  };
  const withPhoto = async (): Promise<string> => {
    const res = await agent.post('/api/me/photos').attach('file', await smallPng(), 'p.png');
    expect(res.status).toBe(201);
    return res.body.photos.at(-1).id;
  };
  const myPhotos = async () => (await agent.get('/api/me')).body.photos as { id: string; verified: boolean }[];
  const onlyProfilePhotosStored = () => {
    for (const key of ta.storage.objects.keys()) expect(key).toMatch(/^photos\//);
    expect(ta.storage.objects.size).toBe(1);
  };

  afterEach(async () => {
    await ta.close();
  });

  describe('with a provider', () => {
    beforeEach(async () => {
      await setup();
    });

    it('verifies on a match and never stores the selfie', async () => {
      const id = await withPhoto();
      const res = await verify(agent);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ verified: true, result: 'match', attemptsLeft: 4, verifiedPhotoIds: [id] });
      expect((await agent.get('/api/me')).body.verified).toBe(true);
      expect(await myPhotos()).toEqual([expect.objectContaining({ id, verified: true })]);
      onlyProfilePhotosStored();
    });

    it('marks only the photos that match the selfie', async () => {
      const [a, b, c] = [await withPhoto(), await withPhoto(), await withPhoto()];
      ta.faces.queue = ['match', 'no_match', 'match'];
      const res = await verify(agent);
      expect(res.body).toMatchObject({ verified: true, result: 'match', verifiedPhotoIds: [a, c] });
      expect((await myPhotos()).map((p) => [p.id, p.verified])).toEqual([
        [a, true],
        [b, false],
        [c, true],
      ]);
    });

    it('only compares the photos that are not verified yet', async () => {
      const a = await withPhoto();
      await verify(agent);
      const b = await withPhoto();
      const before = ta.faces.calls;
      const res = await verify(agent);
      expect(ta.faces.calls).toBe(before + 1);
      expect(res.body.verifiedPhotoIds).toEqual([b]);
      expect((await myPhotos()).every((p) => p.verified)).toBe(true);
      expect(a).not.toBe(b);
    });

    it('answers 409 nothing_to_verify when every photo already has its tick', async () => {
      await withPhoto();
      await verify(agent);
      const calls = ta.faces.calls;
      const res = await verify(agent);
      expect(res.status).toBe(409);
      expect(res.body).toEqual({ error: 'nothing_to_verify' });
      expect(ta.faces.calls).toBe(calls);
      const [{ n }] = await ta.t.db.select({ n: count() }).from(verificationAttempts);
      expect(n).toBe(1);
    });

    it('reports no face when no comparison found one', async () => {
      await withPhoto();
      await withPhoto();
      ta.faces.result = 'no_face';
      const res = await verify(agent);
      expect(res.body).toMatchObject({ verified: false, result: 'no_face', verifiedPhotoIds: [] });
    });

    it('skips a profile photo without a face and keeps comparing', async () => {
      await withPhoto();
      const b = await withPhoto();
      ta.faces.queue = ['no_face', 'match'];
      const res = await verify(agent);
      expect(res.body).toMatchObject({ verified: true, result: 'match', verifiedPhotoIds: [b] });
    });

    it('keeps the profile check after a failed attempt on new photos', async () => {
      await withPhoto();
      await verify(agent);
      await withPhoto();
      ta.faces.result = 'no_match';
      const res = await verify(agent);
      expect(res.body).toMatchObject({ verified: true, result: 'no_match', verifiedPhotoIds: [] });
    });

    it('ignores photos hidden by moderation', async () => {
      const a = await withPhoto();
      await ta.t.db.update(photos).set({ moderationStatus: 'rejected' }).where(eq(photos.id, a));
      const res = await verify(agent);
      expect(res.status).toBe(409);
      expect(res.body).toEqual({ error: 'no_photos' });
    });

    it('reports a mismatch with the attempts left', async () => {
      await withPhoto();
      ta.faces.result = 'no_match';
      const res = await verify(agent);
      expect(res.body).toEqual({ verified: false, result: 'no_match', attemptsLeft: 4, verifiedPhotoIds: [] });
      expect((await agent.get('/api/me')).body.verified).toBe(false);
      onlyProfilePhotosStored();
    });

    it('records every attempt without the image', async () => {
      await withPhoto();
      ta.faces.result = 'no_face';
      await verify(agent);
      const [row] = await ta.t.db.select().from(verificationAttempts);
      expect(Object.keys(row).sort()).toEqual(['createdAt', 'id', 'result', 'userId']);
      expect(row.result).toBe('no_face');
    });

    it('stops at 5 attempts a day without calling the provider', async () => {
      await withPhoto();
      ta.faces.result = 'no_match';
      for (let i = 0; i < 5; i++) expect((await verify(agent)).status).toBe(200);
      const calls = ta.faces.calls;
      const res = await verify(agent);
      expect(res.status).toBe(429);
      expect(res.body).toEqual({ error: 'too_many_attempts' });
      expect(ta.faces.calls).toBe(calls);
    });

    it('requires explicit consent', async () => {
      await withPhoto();
      const res = await verify(agent, false);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'consent_required' });
      expect(ta.faces.calls).toBe(0);
    });

    it('needs an approved photo to compare against', async () => {
      const res = await verify(agent);
      expect(res.status).toBe(409);
      expect(res.body).toEqual({ error: 'no_photos' });
      expect(ta.faces.calls).toBe(0);
    });

    it('rejects something that is not an image', async () => {
      await withPhoto();
      const res = await agent
        .post('/api/me/verification')
        .field('consent', 'true')
        .attach('selfie', Buffer.from('not an image'), 'x.png');
      expect(res.status).toBe(415);
      const [{ n }] = await ta.t.db.select({ n: count() }).from(verificationAttempts);
      expect(n).toBe(0);
    });

    it('requires a selfie file', async () => {
      await withPhoto();
      expect((await agent.post('/api/me/verification').field('consent', 'true')).status).toBe(400);
    });
  });

  it('answers 503 without a provider', async () => {
    await setup({ faceComparer: false });
    await withPhoto();
    const res = await verify(agent);
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: 'verification_unavailable' });
    const [u] = await ta.t.db.select().from(users).where(eq(users.xUserId, 'x-1'));
    expect(u.verifiedAt).toBeNull();
  });
});
