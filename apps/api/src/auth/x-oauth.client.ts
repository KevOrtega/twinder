import { Inject, Injectable, Optional } from '@nestjs/common';
import { ENV, Env } from '../config/env';

const AUTHORIZE_URL = 'https://x.com/i/oauth2/authorize';
const TOKEN_URL = 'https://api.x.com/2/oauth2/token';
const ME_URL = 'https://api.x.com/2/users/me?user.fields=profile_image_url,description';
const SCOPES = 'users.read tweet.read';

/** Injection token to replace global fetch (tests). */
export const FETCH = Symbol('FETCH');

export interface XProfile {
  id: string;
  username: string;
  name: string;
  profileImageUrl: string | null;
  description: string | null;
}

export class XOAuthError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
  ) {
    super(`X API responded ${status}`);
  }
}

@Injectable()
export class XOAuthClient {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Optional() @Inject(FETCH) private readonly fetchFn: typeof fetch = fetch,
  ) {}

  private get redirectUri() {
    return `${this.env.WEB_ORIGIN}/api/auth/x/callback`;
  }

  authorizeUrl(state: string, challenge: string): string {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.env.X_CLIENT_ID,
      redirect_uri: this.redirectUri,
      scope: SCOPES,
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });
    return `${AUTHORIZE_URL}?${params}`;
  }

  async exchangeCode(code: string, verifier: string): Promise<string> {
    const basic = Buffer.from(`${this.env.X_CLIENT_ID}:${this.env.X_CLIENT_SECRET}`).toString('base64');
    const body = await this.request<{ access_token: string }>(TOKEN_URL, {
      method: 'POST',
      headers: { authorization: `Basic ${basic}`, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.redirectUri,
        code_verifier: verifier,
      }).toString(),
    });
    return body.access_token;
  }

  async fetchMe(accessToken: string): Promise<XProfile> {
    const { data } = await this.request<{
      data: { id: string; username: string; name: string; profile_image_url?: string; description?: string };
    }>(ME_URL, { headers: { authorization: `Bearer ${accessToken}` } });
    return {
      id: data.id,
      username: data.username,
      name: data.name,
      profileImageUrl: data.profile_image_url ?? null,
      description: data.description ?? null,
    };
  }

  private async request<T>(url: string, init: RequestInit): Promise<T> {
    const res = await this.fetchFn(url, init);
    if (!res.ok) throw new XOAuthError(res.status, await res.text());
    return (await res.json()) as T;
  }
}
