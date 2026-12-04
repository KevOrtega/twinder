import request from 'supertest';
import type { TestApp } from './test-app';

/** Returns a supertest agent with a logged-in session for the fake X profile. */
export async function loggedInAgent(ta: TestApp) {
  const agent = request.agent(ta.app.getHttpServer());
  const start = await agent.get('/api/auth/x');
  const state = new URL(start.headers.location).searchParams.get('state');
  await agent.get(`/api/auth/x/callback?code=c&state=${state}`);
  return agent;
}
