import { describe, expect, it } from 'vitest';
import { XOAuthClient, XOAuthError } from '../../src/auth/x-oauth.client';
import { testEnv } from '../support/env';

type Call = { url: string; init?: RequestInit };

function fakeFetch(response: { status?: number; body: unknown }) {
  const calls: Call[] = [];
  const fn = (async (url: string | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(response.body), { status: response.status ?? 200 });
  }) as typeof fetch;
  return { fn, calls };
}

describe('XOAuthClient', () => {
  it('builds the authorize URL with all PKCE params', () => {
    const client = new XOAuthClient(testEnv(), fakeFetch({ body: {} }).fn);
    const url = new URL(client.authorizeUrl('the-state', 'the-challenge'));
    expect(url.origin + url.pathname).toBe('https://x.com/i/oauth2/authorize');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'code',
      client_id: 'client-id',
      redirect_uri: 'http://localhost:5173/api/auth/x/callback',
      scope: 'users.read tweet.read',
      state: 'the-state',
      code_challenge: 'the-challenge',
      code_challenge_method: 'S256',
    });
  });

  it('exchanges the code with Basic auth and returns the access token', async () => {
    const { fn, calls } = fakeFetch({ body: { access_token: 'tok', token_type: 'bearer' } });
    const token = await new XOAuthClient(testEnv(), fn).exchangeCode('the-code', 'the-verifier');
    expect(token).toBe('tok');
    expect(calls[0].url).toBe('https://api.x.com/2/oauth2/token');
    const headers = new Headers(calls[0].init?.headers);
    expect(headers.get('authorization')).toBe(
      `Basic ${Buffer.from('client-id:client-secret').toString('base64')}`,
    );
    expect(Object.fromEntries(new URLSearchParams(String(calls[0].init?.body)))).toEqual({
      grant_type: 'authorization_code',
      code: 'the-code',
      redirect_uri: 'http://localhost:5173/api/auth/x/callback',
      code_verifier: 'the-verifier',
    });
  });

  it('maps users/me to an XProfile', async () => {
    const { fn, calls } = fakeFetch({
      body: {
        data: {
          id: '123',
          username: 'kev',
          name: 'Kevin',
          profile_image_url: 'https://pbs.twimg.com/a_normal.jpg',
          description: 'hola',
        },
      },
    });
    const me = await new XOAuthClient(testEnv(), fn).fetchMe('tok');
    expect(calls[0].url).toBe('https://api.x.com/2/users/me?user.fields=profile_image_url,description');
    expect(new Headers(calls[0].init?.headers).get('authorization')).toBe('Bearer tok');
    expect(me).toEqual({
      id: '123',
      username: 'kev',
      name: 'Kevin',
      profileImageUrl: 'https://pbs.twimg.com/a_normal.jpg',
      description: 'hola',
    });
  });

  it('maps missing optional fields to null', async () => {
    const { fn } = fakeFetch({ body: { data: { id: '1', username: 'a', name: 'A' } } });
    const me = await new XOAuthClient(testEnv(), fn).fetchMe('tok');
    expect(me.profileImageUrl).toBeNull();
    expect(me.description).toBeNull();
  });

  it('throws XOAuthError with the status on a non-2xx response', async () => {
    const { fn } = fakeFetch({ status: 401, body: { error: 'unauthorized' } });
    const err = await new XOAuthClient(testEnv(), fn).fetchMe('bad').catch((e) => e);
    expect(err).toBeInstanceOf(XOAuthError);
    expect(err.status).toBe(401);
  });
});
