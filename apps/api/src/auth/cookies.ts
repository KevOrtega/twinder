import type { CookieOptions } from 'express';
import type { Env } from '../config/env';

export const SESSION_COOKIE = 'twinder_session';
export const OAUTH_COOKIE = 'twinder_oauth';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const OAUTH_TTL_MS = 10 * 60 * 1000;

export function cookieOptions(env: Env, maxAge?: number): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    signed: true,
    path: '/',
    ...(maxAge === undefined ? {} : { maxAge }),
  };
}
