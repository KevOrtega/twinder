import { Controller, Get, HttpCode, Inject, Logger, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ENV, Env } from '../config/env';
import { UsersService } from '../users/users.service';
import { cookieOptions, OAUTH_COOKIE, OAUTH_TTL_MS, SESSION_COOKIE, SESSION_TTL_MS } from './cookies';
import { createPkcePair, createState } from './pkce';
import { SessionService } from './session.service';
import { XOAuthClient } from './x-oauth.client';

interface OAuthCookie {
  state: string;
  verifier: string;
}

function parseOAuthCookie(raw: unknown): OAuthCookie | null {
  if (typeof raw !== 'string') return null;
  try {
    const v = JSON.parse(raw) as Partial<OAuthCookie>;
    return typeof v.state === 'string' && typeof v.verifier === 'string' ? (v as OAuthCookie) : null;
  } catch {
    return null;
  }
}

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly x: XOAuthClient,
    private readonly users: UsersService,
    private readonly sessions: SessionService,
  ) {}

  @Get('x')
  start(@Res() res: Response) {
    const state = createState();
    const { verifier, challenge } = createPkcePair();
    res.cookie(OAUTH_COOKIE, JSON.stringify({ state, verifier }), cookieOptions(this.env, OAUTH_TTL_MS));
    res.redirect(302, this.x.authorizeUrl(state, challenge));
  }

  @Get('x/callback')
  async callback(
    @Query() query: Record<string, string | undefined>,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const oauth = parseOAuthCookie(req.signedCookies?.[OAUTH_COOKIE]);
    res.clearCookie(OAUTH_COOKIE, cookieOptions(this.env));
    const fail = () => res.redirect(302, `${this.env.WEB_ORIGIN}/?login_error=1`);

    if (query.error || !query.code || !oauth || query.state !== oauth.state) return fail();

    try {
      const token = await this.x.exchangeCode(query.code, oauth.verifier);
      const profile = await this.x.fetchMe(token);
      const user = await this.users.upsertFromX(profile);
      const sessionId = await this.sessions.create(user.id);
      const me = await this.users.getMe(user);
      res.cookie(SESSION_COOKIE, sessionId, cookieOptions(this.env, SESSION_TTL_MS));
      res.redirect(302, `${this.env.WEB_ORIGIN}${me.profileComplete ? '/app' : '/onboarding'}`);
    } catch (err) {
      this.logger.warn(`X login failed: ${(err as Error).message}`);
      fail();
    }
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const id: unknown = req.signedCookies?.[SESSION_COOKIE];
    if (typeof id === 'string') await this.sessions.destroy(id);
    res.clearCookie(SESSION_COOKIE, cookieOptions(this.env));
  }
}
