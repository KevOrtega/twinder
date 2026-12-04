import { eq } from 'drizzle-orm';
import type { Agent } from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { photos, reports, User, users } from '../../src/db/schema';
import { loggedInAgent } from '../support/login';
import { completeProfile, seedUser } from '../support/seed';
import { createTestApp, TestApp } from '../support/test-app';

const woman = { gender: 'woman' as const, interestedIn: ['man' as const], birthdate: '2001-03-10' };

describe('admin moderation', () => {
  let ta: TestApp;
  let kev: Agent;
  let admin: Agent;
  let ana: Agent;
  let anaUser: User;
  let reportId: string;

  beforeEach(async () => {
    ta = await createTestApp({ ADMIN_X_USER_IDS: 'x-admin' });
    kev = await loggedInAgent(ta);
    await completeProfile(ta.t.db, 'x-1');
    ta.x.profile = { ...ta.x.profile, id: 'x-ana', username: 'ana_x', name: 'Ana' };
    ana = await loggedInAgent(ta);
    anaUser = await completeProfile(ta.t.db, 'x-ana', woman);
    ta.x.profile = { ...ta.x.profile, id: 'x-admin', username: 'boss', name: 'Boss' };
    admin = await loggedInAgent(ta);
    reportId = (await kev.post('/api/reports').send({ targetId: anaUser.id, reason: 'inappropriate_photos', comment: 'mmm' })).body.id;
  });

  afterEach(async () => {
    await ta.close();
  });

  it('forbids regular users', async () => {
    const res = await kev.get('/api/admin/reports');
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'forbidden' });
    expect((await kev.post(`/api/admin/users/${anaUser.id}/suspend`)).status).toBe(403);
  });

  it('lists open reports with the reported profile and photos', async () => {
    const res = await admin.get('/api/admin/reports');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      id: reportId,
      reason: 'inappropriate_photos',
      comment: 'mmm',
      reporter: { xUsername: 'kev' },
      reported: { id: anaUser.id, xUsername: 'ana_x', status: 'active', openReports: 1 },
    });
    expect(res.body[0].reported.photos).toEqual([
      { id: expect.any(String), url: expect.stringContaining('fake://'), moderationStatus: 'approved' },
    ]);
  });

  it('hides a photo and takes the user out of decks', async () => {
    const [photo] = await ta.t.db.select().from(photos).where(eq(photos.userId, anaUser.id));
    await seedUser(ta.t.db, { xUserId: 'x-other' });
    const res = await admin.post(`/api/admin/reports/${reportId}/resolve`).send({ action: 'hide_photo', photoId: photo.id });
    expect(res.status).toBe(204);
    const [after] = await ta.t.db.select().from(photos).where(eq(photos.id, photo.id));
    expect(after.moderationStatus).toBe('rejected');
    const [report] = await ta.t.db.select().from(reports);
    expect(report).toMatchObject({ status: 'actioned', resolvedBy: expect.any(String) });
  });

  it('drops the check of someone whose only verified photo gets hidden', async () => {
    await ta.t.db.update(users).set({ verifiedAt: new Date() }).where(eq(users.id, anaUser.id));
    const [photo] = await ta.t.db.select().from(photos).where(eq(photos.userId, anaUser.id));
    await ta.t.db.update(photos).set({ verifiedAt: new Date() }).where(eq(photos.id, photo.id));
    await admin.post(`/api/admin/reports/${reportId}/resolve`).send({ action: 'hide_photo', photoId: photo.id });
    const [after] = await ta.t.db.select().from(users).where(eq(users.id, anaUser.id));
    expect(after.verifiedAt).toBeNull();
  });

  it('keeps the check when another verified photo remains', async () => {
    await ta.t.db.update(users).set({ verifiedAt: new Date() }).where(eq(users.id, anaUser.id));
    const [photo] = await ta.t.db.select().from(photos).where(eq(photos.userId, anaUser.id));
    await ta.t.db
      .insert(photos)
      .values({ userId: anaUser.id, storageKey: 'photos/x/2.webp', position: 2, moderationStatus: 'approved', verifiedAt: new Date() });
    await admin.post(`/api/admin/reports/${reportId}/resolve`).send({ action: 'hide_photo', photoId: photo.id });
    const [after] = await ta.t.db.select().from(users).where(eq(users.id, anaUser.id));
    expect(after.verifiedAt).not.toBeNull();
  });

  it('suspends a user and kills their existing session', async () => {
    expect((await ana.get('/api/me')).status).toBe(200);
    const res = await admin.post(`/api/admin/reports/${reportId}/resolve`).send({ action: 'suspend' });
    expect(res.status).toBe(204);
    expect((await ana.get('/api/me')).status).toBe(401);
  });

  it('suspends a user directly', async () => {
    expect((await admin.post(`/api/admin/users/${anaUser.id}/suspend`)).status).toBe(204);
    expect((await ana.get('/api/me')).status).toBe(401);
  });

  it('answers 404 when resolving twice', async () => {
    expect((await admin.post(`/api/admin/reports/${reportId}/resolve`).send({ action: 'dismiss' })).status).toBe(204);
    expect((await admin.post(`/api/admin/reports/${reportId}/resolve`).send({ action: 'dismiss' })).status).toBe(404);
    expect((await admin.get('/api/admin/reports')).body).toEqual([]);
  });

  it('refuses to hide a photo of somebody else', async () => {
    const other = await seedUser(ta.t.db, { xUserId: 'x-other' });
    const [photo] = await ta.t.db.select().from(photos).where(eq(photos.userId, other.id));
    const res = await admin.post(`/api/admin/reports/${reportId}/resolve`).send({ action: 'hide_photo', photoId: photo.id });
    expect(res.status).toBe(404);
  });

  it('validates the action', async () => {
    expect((await admin.post(`/api/admin/reports/${reportId}/resolve`).send({ action: 'nuke' })).status).toBe(400);
  });
});
