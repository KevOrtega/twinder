import { vi } from 'vitest';
import type { XProfile } from '../../src/auth/x-oauth.client';

/** Stand-in for XOAuthClient: no network, scriptable profile. */
export class FakeXClient {
  profile: XProfile = {
    id: 'x-1',
    username: 'kev',
    name: 'Kevin',
    profileImageUrl: 'https://pbs.twimg.com/profile_images/1/a_normal.jpg',
    description: 'bio de X',
  };

  authorizeUrl(state: string, challenge: string): string {
    return `https://x.com/i/oauth2/authorize?state=${state}&code_challenge=${challenge}`;
  }

  exchangeCode = vi.fn(async (_code: string, _verifier: string) => 'access-token');

  fetchMe = vi.fn(async (_token: string) => this.profile);
}
