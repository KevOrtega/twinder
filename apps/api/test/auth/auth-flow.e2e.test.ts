import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sessions, users } from '../../src/db/schema';
import { createTestApp, TestApp } from '../support/test-app';

const WEB = 'http://localhost:5173';

/** Runs GET /api/auth/x on the agent and returns the state X would echo back. */
async function startLogin(agent: ReturnType<typeof request.agent>) {
  const res = await agent.get('/api/auth/x');
  return new URL(res.headers.location).searchParams.get('state')!;
}

async function login(agent: ReturnType<typeof request.agent>) {
  const state = await startLogin(agent);
  return agent.get(`/api/auth/x/callback?code=the-code&state=${state}`);
}

function cookieNames(res: request.Response): string[] {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  return (raw ?? []).filter((c) => !/Expires=Thu, 01 Jan 1970/.test(c)).map((c) => c.split('=')[0]);
}

describe('X login flow', () => {
  let ta: TestApp;

  beforeEach(async () => {
    ta = await createTestApp({ ADMIN_X_USER_IDS: 'x-admin' });
  });

  afterEach(async () => {
    await ta.close();
  });

  it('redirects to X authorize and sets the oauth cookie', async () => {
    const res = await request(ta.app.getHttpServer()).get('/api/auth/x');
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/^https:\/\/x\.com\/i\/oauth2\/authorize/);
    expect(cookieNames(res)).toContain('twinder_oauth');
  });

  it('creates the user and a session on a successful callback', async () => {
    const agent = request.agent(ta.app.getHttpServer());
    const res = await login(agent);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(`${WEB}/onboarding`);
    expect(cookieNames(res)).toContain('twinder_session');
    const rows = await ta.t.db.select().from(users);
    expect(rows).toHaveLength(1);
    expect(rows[0].elo).toBe(1000);
    expect(rows[0].bio).toBe('bio de X');
    expect(ta.x.exchangeCode).toHaveBeenCalledWith('the-code', expect.any(String));
  });

  it.each([
    ['the user cancels on X', (s: string) => `?error=access_denied&state=${s}`],
    ['the state does not match', () => `?code=c&state=forged`],
  ])('goes back to the landing without a session when %s', async (_name, query) => {
    const agent = request.agent(ta.app.getHttpServer());
    const state = await startLogin(agent);
    const res = await agent.get(`/api/auth/x/callback${query(state)}`);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(`${WEB}/?login_error=1`);
    expect(cookieNames(res)).not.toContain('twinder_session');
    expect(ta.x.exchangeCode).not.toHaveBeenCalled();
    expect(await ta.t.db.select().from(sessions)).toHaveLength(0);
  });

  it('goes back to the landing when the oauth cookie is missing', async () => {
    const res = await request(ta.app.getHttpServer()).get('/api/auth/x/callback?code=c&state=s');
    expect(res.headers.location).toBe(`${WEB}/?login_error=1`);
    expect(ta.x.exchangeCode).not.toHaveBeenCalled();
  });

  it('goes back to the landing when X fails during the exchange', async () => {
    ta.x.exchangeCode.mockRejectedValueOnce(new Error('X is down'));
    const res = await login(request.agent(ta.app.getHttpServer()));
    expect(res.headers.location).toBe(`${WEB}/?login_error=1`);
    expect(await ta.t.db.select().from(sessions)).toHaveLength(0);
  });

  it('updates the same user on re-login without touching the Twinder bio', async () => {
    await login(request.agent(ta.app.getHttpServer()));
    await ta.t.db.update(users).set({ bio: 'mi bio' });
    ta.x.profile = { ...ta.x.profile, username: 'kev_nuevo' };
    await login(request.agent(ta.app.getHttpServer()));
    const rows = await ta.t.db.select().from(users);
    expect(rows).toHaveLength(1);
    expect(rows[0].xUsername).toBe('kev_nuevo');
    expect(rows[0].bio).toBe('mi bio');
  });

  it('gives the admin role to ids in ADMIN_X_USER_IDS', async () => {
    ta.x.profile = { ...ta.x.profile, id: 'x-admin' };
    await login(request.agent(ta.app.getHttpServer()));
    const [u] = await ta.t.db.select().from(users);
    expect(u.role).toBe('admin');
  });

  it('serves /api/me only with a valid session', async () => {
    const anon = await request(ta.app.getHttpServer()).get('/api/me');
    expect(anon.status).toBe(401);
    expect(anon.body).toEqual({ error: 'unauthenticated' });

    const agent = request.agent(ta.app.getHttpServer());
    await login(agent);
    const me = await agent.get('/api/me');
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ xUsername: 'kev', elo: 1000, eloPublic: false, profileComplete: false, photos: [] });
  });

  it('rejects an expired session', async () => {
    const agent = request.agent(ta.app.getHttpServer());
    await login(agent);
    await ta.t.db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) });
    expect((await agent.get('/api/me')).status).toBe(401);
  });

  it('rejects the session of a suspended user', async () => {
    const agent = request.agent(ta.app.getHttpServer());
    await login(agent);
    await ta.t.db.update(users).set({ status: 'suspended' }).where(eq(users.xUserId, 'x-1'));
    expect((await agent.get('/api/me')).status).toBe(401);
  });

  it('logs out', async () => {
    const agent = request.agent(ta.app.getHttpServer());
    await login(agent);
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/me')).status).toBe(401);
    expect(await ta.t.db.select().from(sessions)).toHaveLength(0);
  });
});
